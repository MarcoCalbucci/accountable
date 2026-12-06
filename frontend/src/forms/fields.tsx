import { ChevronDown } from "lucide-react";
import { Select as Radix } from "radix-ui";
import { type ReactNode, useId } from "react";
import { type Control, type FieldPath, type FieldValues, type UseFormSetError, useController } from "react-hook-form";
import { ApiError } from "../api/client";
import ui from "../components/ui.module.css";
import styles from "./form.module.css";

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  wide?: boolean;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}

/** A label above a field, with its error or hint under it. */
export function Field({ label, required, error, hint, wide, children }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={wide ? `${styles.field} ${styles.wide}` : styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {required && (
          <span className={styles.required} aria-hidden>
            {" *"}
          </span>
        )}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": note ? `${id}-note` : undefined })}
      {note && (
        <span id={`${id}-note`} className={error ? styles.error : styles.hint}>
          {note}
        </span>
      )}
    </div>
  );
}

export interface OptionGroup {
  label?: string;
  options: { value: string; label: string }[];
}

interface SelectProps {
  id?: string;
  value: string;
  groups: OptionGroup[];
  /** Adds a first choice that links to nothing, with this text. Its value is "". */
  none?: string;
  onChange: (value: string) => void;
}

// Radix doesn't allow an empty value.
const NONE = "none";

export function Select({ value, groups, none, onChange, ...aria }: SelectProps) {
  return (
    <Radix.Root value={value || NONE} onValueChange={(next) => onChange(next === NONE ? "" : next)}>
      <Radix.Trigger {...aria} className={`${ui.input} ${styles.trigger}`}>
        <Radix.Value />
        <Radix.Icon asChild>
          <ChevronDown size={16} aria-hidden />
        </Radix.Icon>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content className={styles.options} position="popper" sideOffset={4}>
          <Radix.Viewport>
            {none && <Option value={NONE} label={none} />}
            {groups.map((group, index) => (
              <Radix.Group key={group.label ?? index}>
                {group.label && <Radix.Label className={styles.group}>{group.label}</Radix.Label>}
                {group.options.map((option) => (
                  <Option key={option.value} {...option} />
                ))}
              </Radix.Group>
            ))}
          </Radix.Viewport>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

function Option({ value, label }: { value: string; label: string }) {
  return (
    <Radix.Item className={styles.option} value={value}>
      <Radix.ItemText>{label}</Radix.ItemText>
    </Radix.Item>
  );
}

interface SelectFieldProps<Values extends FieldValues> {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  groups: OptionGroup[];
  none?: string;
  required?: boolean;
  wide?: boolean;
  onPicked?: (value: string) => void;
}

export function SelectField<Values extends FieldValues>(props: SelectFieldProps<Values>) {
  const { control, name, groups, none, onPicked, ...field } = props;
  const controller = useController({ control, name });
  return (
    <Field {...field} error={controller.fieldState.error?.message}>
      {(aria) => (
        <Select
          {...aria}
          value={controller.field.value}
          groups={groups}
          none={none}
          onChange={(value) => {
            controller.field.onChange(value);
            onPicked?.(value);
          }}
        />
      )}
    </Field>
  );
}

export function FormActions({ ready, error, onCancel }: { ready: boolean; error?: string; onCancel?: () => void }) {
  return (
    <div className={styles.actions}>
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
      {onCancel && (
        <button type="button" className={ui.filled} onClick={onCancel}>
          Cancel
        </button>
      )}
      <button type="submit" className={ui.primary} disabled={!ready}>
        Save
      </button>
    </div>
  );
}

/** Puts the backend's messages under their fields, or a general one beside the buttons. */
export function showErrors<Values extends FieldValues>(error: Error, values: Values, setError: UseFormSetError<Values>) {
  const fields = error instanceof ApiError ? Object.entries(error.fields).filter(([name]) => name in values) : [];
  fields.forEach(([name, message]) => setError(name as FieldPath<Values>, { message }));
  if (fields.length === 0) setError("root", { message: error.message });
}

/** In forms, "" means no link. */
export const toId = (value: string) => (value ? Number(value) : null);
export const fromId = (id: number | null | undefined) => (id ? String(id) : "");
export const toOptions = (items: { id: number; name: string }[]) =>
  items.map((item) => ({ value: String(item.id), label: item.name }));
