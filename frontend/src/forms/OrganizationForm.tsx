import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useOrganizations, useSaveOrganization } from "../api/queries";
import type { Organization } from "../api/types";
import { Dialog } from "../components/Dialog";
import ui from "../components/ui.module.css";
import { Field, FormActions, showErrors } from "./fields";
import styles from "./form.module.css";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  website: z.string().trim(),
  industry: z.string().trim(),
  notes: z.string().trim(),
});

export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const save = useSaveOrganization();
  const industries = [...new Set((useOrganizations().data ?? []).flatMap((item) => item.industry ?? []))].sort();
  const listId = useId();
  const { register, handleSubmit, watch, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const { errors } = formState;

  const submit = handleSubmit((values) =>
    save.mutate(
      { id: organization?.id, values },
      { onSuccess: onClose, onError: (error) => showErrors(error, values, setError) },
    ),
  );

  return (
    <Dialog title={organization ? "Edit organization" : "New organization"} onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <Field label="Name" required wide error={errors.name?.message}>
          {(props) => <input {...props} {...register("name")} className={ui.input} autoComplete="off" required />}
        </Field>
        <Field label="Website" error={errors.website?.message}>
          {(props) => <input {...props} {...register("website")} className={ui.input} autoComplete="off" />}
        </Field>
        <Field label="Industry" error={errors.industry?.message}>
          {(props) => (
            <input {...props} {...register("industry")} className={ui.input} autoComplete="off" list={listId} />
          )}
        </Field>
        <datalist id={listId}>
          {industries.map((industry) => (
            <option key={industry} value={industry} />
          ))}
        </datalist>
        <Field label="Notes" wide error={errors.notes?.message}>
          {(props) => <textarea {...props} {...register("notes")} className={ui.input} rows={3} />}
        </Field>
        <FormActions
          ready={watch("name").trim() !== "" && !save.isPending}
          error={errors.root?.message}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
