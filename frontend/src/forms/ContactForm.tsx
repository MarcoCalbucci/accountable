import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useOrganizations, useSaveContact } from "../api/queries";
import type { Contact } from "../api/types";
import { Dialog } from "../components/Dialog";
import ui from "../components/ui.module.css";
import { STATUSES } from "../lib/stages";
import { Field, FormActions, SelectField, fromId, showErrors, toId, toOptions } from "./fields";
import styles from "./form.module.css";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  email: z
    .string()
    .trim()
    .regex(/^$|^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/, "Enter an email address such as name@company.com."),
  phone: z.string().trim(),
  job_title: z.string().trim(),
  organization_id: z.string(),
  status: z.enum(["lead", "qualified", "customer"]),
});

export function ContactForm({ contact, onClose }: { contact?: Contact; onClose: () => void }) {
  const save = useSaveContact();
  const organizations = useOrganizations().data;
  const { register, control, handleSubmit, watch, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: contact?.name ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      job_title: contact?.job_title ?? "",
      organization_id: fromId(contact?.organization_id),
      status: contact?.status ?? "lead",
    },
  });
  const { errors } = formState;

  const submit = handleSubmit((values) =>
    save.mutate(
      { id: contact?.id, values: { ...values, organization_id: toId(values.organization_id) } },
      { onSuccess: onClose, onError: (error) => showErrors(error, values, setError) },
    ),
  );

  return (
    <Dialog title={contact ? "Edit contact" : "New contact"} onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <Field label="Name" required error={errors.name?.message}>
          {(props) => <input {...props} {...register("name")} className={ui.input} autoComplete="off" required />}
        </Field>
        <SelectField
          control={control}
          name="status"
          label="Status"
          required
          groups={[{ options: STATUSES.map(({ key, name }) => ({ value: key, label: name })) }]}
        />
        <Field label="Email" error={errors.email?.message}>
          {(props) => <input {...props} {...register("email")} className={ui.input} type="email" autoComplete="off" />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(props) => <input {...props} {...register("phone")} className={ui.input} type="tel" autoComplete="off" />}
        </Field>
        <Field label="Job title" error={errors.job_title?.message}>
          {(props) => <input {...props} {...register("job_title")} className={ui.input} autoComplete="off" />}
        </Field>
        {organizations && (
          <SelectField
            control={control}
            name="organization_id"
            label="Organization"
            none="No organization"
            groups={[{ options: toOptions(organizations) }]}
          />
        )}
        <FormActions
          ready={watch("name").trim() !== "" && !save.isPending}
          error={errors.root?.message}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
