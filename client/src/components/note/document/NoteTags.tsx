import {
  type Note,
  type UpdateNotePropertiesInput,
} from "@/api/note";
import { deleteTagAtom, tagListAtom } from "@/store/atom/tagAtom";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { Select } from "./Select";

type NoteTagsProps = {
  data: Note;
  className?: string;
  onUpdate: (newData: UpdateNotePropertiesInput) => void;
};

export default function NoteTags({
  data,
  className,
  onUpdate,
}: NoteTagsProps) {
  const { tags } = data;
  const tagsQuery = useAtomValue(tagListAtom);
  const deleteTagMutation = useAtomValue(deleteTagAtom);

  /** @param nextTags 选择器返回的完整标签列表。@returns 无返回值。 */
  const handleTagsChange = useCallback(
    (nextTags: string[]): void => {
      onUpdate({ tags: nextTags });
    },
    [onUpdate],
  );

  const handleDeleteTag = useCallback(
    (tagName: string) => {
      deleteTagMutation.mutate({ name: tagName });
    },
    [deleteTagMutation],
  );

  return (
    <div
      className={clsx(tags.length > 0 && "mb-2 min-h-7", className)}
    >
      {tags.length === 0 ? null : (
        <Select
          value={tags}
          placeholder="添加标签"
          creatable
          variant="inline"
          onChange={handleTagsChange}
          onDeleteOption={handleDeleteTag}
          options={tagsQuery.data ?? []}
        />
      )}
    </div>
  );
}
