import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useSaveActivity } from "../api/queries";
import type { ActivityType, Deal } from "../api/types";
import { ACTIVITY_TYPES } from "../forms/ActivityForm";
import { Field, FormActions, SelectField, showErrors, toId, toOptions } from "../forms/fields";
import { useNow } from "../lib/useNow";
import styles from "./Timeline.module.css";
import ui from "./ui.module.css";

const schema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z.string().trim().min(1, "Enter a description."),
  occurred_at: z.string(),
  deal_id: z.string(),
  follow_up_date: z.string(),
});

interface Props {
  contactId?: number;
  dealId?: number;
  /** On a contact's page, the deals to choose from. */
  deals?: Deal[];
}

/** The box above a timeline. On a deal it leaves the contact empty: the main contact sees it anyway. */
export function LogActivity({ contactId, dealId, deals = [] }: Props) {
  const save = useSaveActivity();
  const now = useNow();
  const [openedAt, setOpenedAt] = useState(now);
  const { register, control, handleSubmit, watch, setValue, setError, reset, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      type: "note" as ActivityType,
      description: "",
      occurred_at: openedAt,
      deal_id: "",
      follow_up_date: "",
    },
  });
  const { errors } = formState;
  const type = watch("type");

  const submit = handleSubmit((values) =>
    save.mutate(
      {
        values: {
          type: values.type,
          description: values.description,
          contact_id: contactId ?? null,
          deal_id: dealId ?? toId(values.deal_id),
          // Left as it was, it means now, which the server knows to the second.
          occurred_at: values.occurred_at && values.occurred_at !== openedAt ? values.occurred_at : undefined,
          follow_up_date: values.follow_up_date || null,
        },
      },
      {
        onSuccess: () => {
          const time = now();
          setOpenedAt(time);
          reset({ type: values.type, description: "", occurred_at: time, deal_id: "", follow_up_date: "" });
        },
        onError: (error) => showErrors(error, values, setError),
      },
    ),
  );

  return (
    <form className={`${ui.panel} ${styles.log}`} onSubmit={submit} noValidate aria-label="Log activity">
      <div className={styles.logHead}>
        <h2 className={ui.panelTitle}>Log activity</h2>
        <div className={`${ui.segments} ${ui.onPanel}`} role="group" aria-label="Type">
          {ACTIVITY_TYPES.map(({ key, name }) => (
            <button
              key={key}
              type="button"
              className={ui.segment}
              aria-pressed={type === key}
              onClick={() => setValue("type", key)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <Field label="Description" required error={errors.description?.message}>
        {(props) => <textarea {...props} {...register("description")} className={ui.input} rows={2} required />}
      </Field>
      <div className={styles.logRow}>
        <Field label="When" error={errors.occurred_at?.message}>
          {(props) => <input {...props} {...register("occurred_at")} className={ui.input} type="datetime-local" />}
        </Field>
        <Field label="Follow-up date" error={errors.follow_up_date?.message}>
          {(props) => <input {...props} {...register("follow_up_date")} className={ui.input} type="date" />}
        </Field>
        {deals.length > 0 && (
          <SelectField
            control={control}
            name="deal_id"
            label="Deal"
            none="No deal"
            groups={[{ options: toOptions(deals) }]}
          />
        )}
        <FormActions
          ready={watch("description").trim() !== "" && !save.isPending}
          error={errors.root?.message ?? errors.deal_id?.message}
        />
      </div>
    </form>
  );
}
