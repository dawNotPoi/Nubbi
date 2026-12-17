import type { NoteContentOptions, UpdateNoteContentResult } from "@shared/contracts/note";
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

/** 切换笔记发布状态 */
export const publishNote = async (
  userId: string,
  noteId: string,
  published: boolean,
): Promise<NoteDocument> => {
  const updatedNote = await note.findOneAndUpdate(
    { _id: noteId, userId, deletedAt: null },
    { $set: { published } },
    { new: true },
  );

  if (!updatedNote) throw httpError(404, "Note not found");
  return updatedNote;
};

export { recalculateHasChildren } from "./structure-update";
