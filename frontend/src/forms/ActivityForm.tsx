import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useContacts, useDeals, useSaveActivity } from "../api/queries";
import type { ActivityType, TimelineEntry } from "../api/types";
import { Dialog } from "../components/Dialog";
import ui from "../components/ui.module.css";
import { toInputTime } from "../lib/format";
import { Field, FormActions, SelectField, fromId, showErrors, toId, toOptions } from "./fields";
import styles from "./form.module.css";

export const ACTIVITY_TYPES: { key: ActivityType; name: string }[] = [
  { key: "note", name: "Note" },
  { key: "call", name: "Call" },
  { key: "email", name: "Email" },
];

const schema = z
  .object({
    type: z.enum(["note", "call", "email"]),
    description: z.string().trim().min(1, "Enter a description."),
    occurred_at: z.string().min(1, "Enter a date and time."),
    contact_id: z.string(),
    deal_id: z.string(),
    follow_up_date: z.string(),
    follow_up_done: z.boolean(),
  })
  .refine((values) => values.contact_id || values.deal_id, {
    path: ["contact_id"],
    message: "Choose a contact or a deal.",
  });

/** Edits an activity that's already logged. LogActivity adds new ones. */
export function ActivityForm({ activity, onClose }: { activity: TimelineEntry; onClose: () => void }) {
  const save = useSaveActivity();
  const contacts = useContacts().data?.items;
  const deals = useDeals().data;
  const { register, control, handleSubmit, watch, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      type: activity.type as ActivityType,
      description: activity.description,
      occurred_at: toInputTime(activity.at),
      contact_id: fromId(activity.contact?.id),
      deal_id: fromId(activity.deal?.id),
      follow_up_date: activity.follow_up_date ?? "",
      follow_up_done: activity.follow_up_done,
    },
  });
  const { errors, dirtyFields } = formState;

  const submit = handleSubmit((values) =>
    save.mutate(
      {
        id: activity.id,
        values: {
          ...values,
          // The field has no seconds, so sending it back unchanged would move the activity.
          occurred_at: dirtyFields.occurred_at ? values.occurred_at : undefined,
          contact_id: toId(values.contact_id),
          deal_id: toId(values.deal_id),
          follow_up_date: values.follow_up_date || null,
        },
      },
      { onSuccess: onClose, onError: (error) => showErrors(error, values, setError) },
    ),
  );

  return (
    <Dialog title="Edit activity" onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <SelectField
          control={control}
          name="type"
          label="Type"
          required
          groups={[{ options: ACTIVITY_TYPES.map(({ key, name }) => ({ value: key, label: name })) }]}
        />
        <Field label="When" required error={errors.occurred_at?.message}>
          {(props) => (
            <input {...props} {...register("occurred_at")} className={ui.input} type="datetime-local" required />
          )}
        </Field>
        <Field label="Description" required wide error={errors.description?.message}>
          {(props) => <textarea {...props} {...register("description")} className={ui.input} rows={3} required />}
        </Field>
        {contacts && deals && (
          <>
            <SelectField
              control={control}
              name="contact_id"
              label="Contact"
              none="No contact"
              groups={[{ options: toOptions(contacts) }]}
            />
            <SelectField
              control={control}
              name="deal_id"
              label="Deal"
              none="No deal"
              groups={[{ options: toOptions(deals) }]}
            />
          </>
        )}
        <Field label="Follow-up date" error={errors.follow_up_date?.message}>
          {(props) => <input {...props} {...register("follow_up_date")} className={ui.input} type="date" />}
        </Field>
        {watch("follow_up_date") && (
          <Field label="Follow-up done">
            {(props) => <input {...props} {...register("follow_up_done")} className={ui.checkbox} type="checkbox" />}
          </Field>
        )}
        <FormActions
          ready={watch("description").trim() !== "" && watch("occurred_at") !== "" && !save.isPending}
          error={errors.root?.message}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
