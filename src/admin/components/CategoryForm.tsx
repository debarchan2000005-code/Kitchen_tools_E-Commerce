import { useState } from "react";
import { addCategory, updateCategory, type CategoryRow } from "../../lib/categories";
import { errorMessage, toSlug } from "../../lib/adminData";
import { uploadImage } from "../../lib/imageStorage";
import { Button, Field, InlineMessage, Modal, TextArea, TextInput, useToast } from "../ui";
import { ImageField, useImageDraft } from "./ImageField";

interface Props {
  category: CategoryRow | null;
  onClose: () => void;
  onSaved: () => void;
}

// Category images live in the existing product-images bucket (under categories/)
// so no new bucket or policy is required.
const uploadCategoryImage = (blob: Blob) => uploadImage("product-images", blob, "categories/category");

export function CategoryForm({ category, onClose, onSaved }: Props) {
  const toast = useToast();
  const isEdit = !!category;
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const image = useImageDraft(category?.image_url);

  async function save() {
    setFormError(null);
    if (!name.trim()) {
      setNameError("Enter a category name.");
      return;
    }
    setNameError(null);
    setSaving(true);
    let committed: Awaited<ReturnType<typeof image.commit>> | null = null;
    try {
      committed = await image.commit(uploadCategoryImage);
      const payload = {
        name: name.trim(),
        // Editing keeps the existing slug so storefront links never change.
        slug: isEdit ? category!.slug || toSlug(name) : toSlug(name),
        description: description.trim(),
        image_url: committed.url, // existing image is preserved unless changed on purpose
      };
      try {
        if (isEdit) await updateCategory(category!.id, payload);
        else await addCategory(payload);
      } catch (e) {
        await committed.abandonUpload();
        throw e;
      }
      await committed.finish();
      toast.success(isEdit ? "Category updated." : "Category added.");
      onSaved();
    } catch (e) {
      setFormError(`Couldn’t save the category. ${errorMessage(e)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      persistent
      title={isEdit ? "Edit category" : "Add category"}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="success" onClick={save} loading={saving}>{isEdit ? "Save changes" : "Add category"}</Button>
        </>
      }
    >
      <div className="space-y-5">
        {formError && <InlineMessage tone="error">{formError}</InlineMessage>}
        <Field label="Name" htmlFor="cf-name" required error={nameError}>
          <TextInput id="cf-name" value={name} invalid={!!nameError} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Description" htmlFor="cf-desc">
          <TextArea id="cf-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <ImageField
          label="Category image"
          value={image.preview}
          onPick={image.pick}
          onRemove={image.remove}
          aspect={1}
          maxSize={900}
          pending={image.dirty}
          disabled={saving}
          hint="Shown as a square tile on the storefront."
        />
      </div>
    </Modal>
  );
}
