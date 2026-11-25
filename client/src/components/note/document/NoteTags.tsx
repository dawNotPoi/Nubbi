import {
  type Note,
  type UpdateNotePropertiesInput,
} from "@/api/note";
import { deleteTagAtom, tagListAtom } from "@/store/atom/tagAtom";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { Select } from "./Select";

type NoteTagsProps = {
  data: Note;
  onUpdate: (newData: UpdateNotePropertiesInput) => void;
};

export default function NoteTags({
  data,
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

  if (!tags.length) return null;
  return (
    <Select
      className="mt-2.5"
      value={tags}
      placeholder="添加标签"
      creatable
      variant="inline"
      onChange={handleTagsChange}
      onDeleteOption={handleDeleteTag}
      options={tagsQuery.data ?? []}
    />
  );
}
