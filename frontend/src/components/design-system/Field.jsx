import { useId } from 'react';

export default function Field({
  as = 'input',
  label,
  hint,
  error,
  id,
  options = [],
  className = '',
  inputClassName = '',
  children,
  ...props
}) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  const controlClassName = `input ${error ? 'input-error' : ''} ${inputClassName}`;
  const controlProps = {
    id: fieldId,
    className: controlClassName,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy,
    ...props,
  };

  let control;

  if (as === 'textarea') {
    control = <textarea {...controlProps} />;
  } else if (as === 'select') {
    control = (
      <select {...controlProps}>
        {children}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else {
    control = <input {...controlProps} />;
  }

  return (
    <div className={`min-w-0 ${className}`}>
      {label ? (
        <label htmlFor={fieldId} className="label">
          {label}
          {props.required ? <span aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      {control}
      {error ? (
        <p id={errorId} className="mt-2 font-ui text-label font-semibold text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-2 font-ui text-label text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
