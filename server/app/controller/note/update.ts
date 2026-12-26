import type {
  NoteContentOptions,
  NoteMetaEntry,
  UpdateNoteContentResult,
  UpdateNoteSeriesBody,
} from "@shared/contracts/note";
import { httpError } from "@/common/http-error";
import note, {
  type NoteDocument,
  type NoteEntity,
} from "@/models/note";
import type { FilterQuery } from "mongoose";
import {
  normalizeNoteProperties,
  type NotePropertiesInput,
} from "./note-properties";
import { moveNote } from "./structure-update";

export type { NotePropertiesInput } from "./note-properties";

/** 更新笔记输入参数 */
export type UpdateNoteInput = {
  userId: string;
  _id: string;
  config: NotePropertiesInput;
};

/** 更新笔记元数据（对外入口） */
export const updateNote = async (
  req: UpdateNoteInput,
): Promise<NoteDocument> => {
  return await updateNoteMeta(req.userId, req._id, req.config);
};

/**
 * 用修订号检测并发写入，冲突时附上服务端当前版本。
 * @param userId 当前账号。
 * @param noteId 目标笔记。
 * @param content 待写入的完整正文。
 * @param options 可选的基准修订号和写入标识。
 * @returns 成功保存的笔记或带最新修订号的冲突信息。
 */
export const updateNoteContent = async (
  userId: string,
  noteId: string,
  content: string,
  options: NoteContentOptions = {},
): Promise<UpdateNoteContentResult<NoteDocument>> => {
  const hasBaseRevision = typeof options.baseContentRevision === "number";
  const existingNote = await note
    .findOne({ _id: noteId, userId, deletedAt: null })
    .select("contentRevision status")
    .lean();

  if (!existingNote) {
    throw httpError(404, "Note not found");
  }

  const serverContentRevision = existingNote.contentRevision ?? 0;

  if (
    hasBaseRevision &&
    options.baseContentRevision !== serverContentRevision
  ) {
    const currentNote = await note.findOne({ _id: noteId, userId });

    return {
      accepted: false,
      clientMutationId: options.clientMutationId,
      conflict: { serverContentRevision },
      note: currentNote,
    };
  }

  const updateFilter: FilterQuery<NoteEntity> = {
    _id: noteId,
    userId,
    deletedAt: null,
  };

  if (hasBaseRevision) {
    if (options.baseContentRevision === 0) {
      updateFilter.$or = [
        { contentRevision: 0 },
        { contentRevision: { $exists: false } },
      ];
    } else {
      updateFilter.contentRevision = options.baseContentRevision;
    }
  }

  const updatedNote = await note.findOneAndUpdate(
    updateFilter,
    {
      $inc: { contentRevision: 1 },
      $set: {
        content,
        ...(existingNote.status === "inbox" ? { status: "active" } : {}),
      },
    },
    { new: true },
  );

  if (!updatedNote) {
    const currentNote = await note.findOne({
      _id: noteId,
      userId,
      deletedAt: null,
    });

    return {
      accepted: false,
      clientMutationId: options.clientMutationId,
      conflict: {
        serverContentRevision: currentNote?.contentRevision ?? 0,
      },
      note: currentNote,
    };
  }

  return {
    accepted: true,
    clientMutationId: options.clientMutationId,
    note: updatedNote,
  };
};

/** 更新笔记元数据：含 parentId 时走移动流程，否则直接更新属性 */
export const updateNoteMeta = async (
  userId: string,
  noteId: string,
  properties: NotePropertiesInput,
): Promise<NoteDocument> => {
  const nextProperties = normalizeNoteProperties(properties);

  if (Object.prototype.hasOwnProperty.call(nextProperties, "parentId")) {
    const { parentId, ...propertiesToUpdate } = nextProperties;
    return await moveNote(
      userId,
      noteId,
      parentId as string | null,
      propertiesToUpdate,
    );
  }

  const updatedNote = await note.findOneAndUpdate(
    { _id: noteId, userId, deletedAt: null },
    {
      $set: {
        ...nextProperties,
      },
    },
    { new: true },
  );

  if (!updatedNote) throw httpError(404, "Note not found");
  return updatedNote;
};

/**
 * 开启时把密码检查放入同一次更新，避免编辑页打开后新增的密码被忽略。
 * @param userId 登录账号。
 * @param noteId 目标笔记标识。
 * @param published 是否公开，撤回不受密码限制。
 * @returns 切换后的单篇笔记。
 */
export const publishNote = async (
  userId: string,
  noteId: string,
  published: boolean,
): Promise<NoteDocument> => {
  const owned = { _id: noteId, userId, deletedAt: null };
  const filter = published ? { ...owned, password: { $in: [null, ""] } } : owned;
  const updatedNote = await note.findOneAndUpdate(filter, { $set: { published } }, { new: true });
  if (updatedNote) return updatedNote;
  if (published && await note.exists(owned)) {
    throw httpError(409, "带密码的笔记不能公开");
  }
  throw httpError(404, "Note not found");
};

/**
 * 在同一次写入中保留其他属性，避免作者编辑系列时覆盖另一端刚保存的摘要。
 * @param userId 当前账号。
 * @param input 已校验的笔记及系列信息，空值表示移出系列。
 * @returns 更新后的属性列表，供编辑器同步缓存。
 */
export async function updateNoteSeries(
  userId: string,
  { noteId, series }: UpdateNoteSeriesBody,
): Promise<NoteMetaEntry[]> {
  const entries = series ? [
    { key: "series", type: "text", value: series.name },
    { key: "seriesOrder", type: "number", value: series.order },
  ] : [];
  const retained = {
    $filter: {
      input: { $ifNull: ["$meta", []] },
      as: "entry",
      cond: { $not: [{ $in: ["$$entry.key", ["series", "seriesOrder"]] }] },
    },
  };
  // 名称以美元符号开头时也只按字符串保存。
  const saved = await note.findOneAndUpdate(
    { _id: noteId, userId, deletedAt: null },
    [{ $set: { meta: { $concatArrays: [retained, { $literal: entries }] } } }],
    { new: true },
  ).select("meta").lean();
  if (!saved) throw httpError(404, "笔记不存在或已删除");
  return saved.meta;
}

export { recalculateHasChildren } from "./structure-update";
