import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useContacts, useOrganizations, useSaveDeal } from "../api/queries";
import type { Deal, StageKey } from "../api/types";
import { Dialog } from "../components/Dialog";
import ui from "../components/ui.module.css";
import { announceStageChange } from "../lib/stageMessage";
import { findStage, useMeta } from "../lib/stages";
import { Field, FormActions, type OptionGroup, SelectField, fromId, showErrors, toId, toOptions } from "./fields";
import styles from "./form.module.css";

const PERCENT = "Enter a whole number from 0 to 100.";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  organization_id: z.string(),
  main_contact_id: z.string(),
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  // "$12,500" is fine too.
  value: z
    .string()
    .trim()
    .regex(/^\$?\s*(\d+|\d{1,3}(,\d{3})+)$/, "Enter whole dollars, 0 or more."),
  probability: z
    .string()
    .trim()
    .regex(/^\d+$/, PERCENT)
    .refine((text) => Number(text) <= 100, PERCENT),
  close_date: z.string(),
});

interface Props {
  deal?: Deal;
  /** Where a new deal starts. */
  stage?: StageKey;
  onClose: () => void;
}

export function DealForm({ deal, stage = "new", onClose }: Props) {
  const { stages, today } = useMeta();
  const save = useSaveDeal();
  const organizations = useOrganizations().data;
  const contacts = useContacts().data?.items;
  const startStage = deal?.stage ?? stage;
  const { register, control, handleSubmit, watch, setValue, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: fromId(deal?.organization_id),
      main_contact_id: fromId(deal?.main_contact_id),
      stage: startStage,
      value: deal ? String(deal.value) : "",
      probability: String(deal?.probability ?? findStage(stages, startStage).probability),
      close_date: deal?.close_date ?? "",
    },
  });
  const { errors } = formState;
  const [name, value, organizationId, stageKey] = watch(["name", "value", "organization_id", "stage"]);
  const closed = !findStage(stages, stageKey).open;
  // Moving a deal to Won or Lost closes it today, whatever its expected date was.
  const closesToday = closed && deal !== undefined && stageKey !== deal.stage;

  function pickStage(key: string) {
    const next = findStage(stages, key as StageKey);
    const unchanged = key === deal?.stage;
    setValue("probability", String(unchanged ? deal.probability : next.probability), { shouldValidate: true });
    if (deal) setValue("close_date", next.open || unchanged ? (deal.close_date ?? "") : today);
  }

  const submit = handleSubmit((values) =>
    save.mutate(
      {
        id: deal?.id,
        values: {
          ...values,
          organization_id: toId(values.organization_id),
          main_contact_id: toId(values.main_contact_id),
          value: Number(values.value.replace(/[$,\s]/g, "")),
          probability: Number(values.probability),
          close_date: values.close_date || null,
        },
      },
      {
        onSuccess: (saved) => {
          announceStageChange(saved, stages);
          onClose();
        },
        onError: (error) => showErrors(error, values, setError),
      },
    ),
  );

  // The organization's own contacts come first.
  function contactGroups(): OptionGroup[] {
    const everyone = contacts ?? [];
    const colleagues = everyone.filter((item) => organizationId !== "" && item.organization_id === toId(organizationId));
    if (colleagues.length === 0) return [{ options: toOptions(everyone) }];
    return [
      { label: colleagues[0].organization_name ?? "", options: toOptions(colleagues) },
      { label: "Everyone else", options: toOptions(everyone.filter((item) => !colleagues.includes(item))) },
    ];
  }

  return (
    <Dialog title={deal ? "Edit deal" : "New deal"} onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <Field label="Name" required wide error={errors.name?.message}>
          {(props) => <input {...props} {...register("name")} className={ui.input} autoComplete="off" required />}
        </Field>
        {organizations && contacts && (
          <>
            <SelectField
              control={control}
              name="organization_id"
              label="Organization"
              none="No organization"
              groups={[{ options: toOptions(organizations) }]}
            />
            <SelectField
              control={control}
              name="main_contact_id"
              label="Main contact"
              none="No main contact"
              groups={contactGroups()}
            />
          </>
        )}
        <SelectField
          control={control}
          name="stage"
          label="Stage"
          required
          groups={[{ options: stages.map((item) => ({ value: item.key, label: item.name })) }]}
          onPicked={pickStage}
        />
        <Field label="Value" required error={errors.value?.message}>
          {(props) => (
            <div className={styles.affix}>
              <span aria-hidden>$</span>
              <input
                {...props}
                {...register("value")}
                className={ui.input}
                inputMode="numeric"
                autoComplete="off"
                required
              />
            </div>
          )}
        </Field>
        <Field
          label="Probability"
          error={errors.probability?.message}
          hint={closed ? "Fixed for won and lost deals." : undefined}
        >
          {(props) => (
            <div className={styles.affix}>
              <span className={styles.after} aria-hidden>
                %
              </span>
              <input
                {...props}
                {...register("probability")}
                className={ui.input}
                inputMode="numeric"
                autoComplete="off"
                readOnly={closed}
              />
            </div>
          )}
        </Field>
        <Field
          label={closed ? "Close date" : "Expected close date"}
          error={errors.close_date?.message}
          hint={closesToday ? "Closes today." : undefined}
        >
          {(props) => (
            <input
              {...props}
              {...register("close_date")}
              className={ui.input}
              type="date"
              max={closed ? today : undefined}
              readOnly={closesToday}
            />
          )}
        </Field>
        <FormActions
          ready={name.trim() !== "" && value.trim() !== "" && !save.isPending}
          error={errors.root?.message}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
