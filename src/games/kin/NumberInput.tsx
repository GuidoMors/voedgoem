import { useId, useRef, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "step"> & {
  "aria-label": string;
  value: string | number;
  step?: number;
  onValueChange: (value: string) => void;
};

// A number between a minus and a plus button; it can also be typed.
export function NumberInput({ onValueChange, id, ...props }: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const input = useRef<HTMLInputElement>(null);
  const value = props.value === "" ? NaN : Number(props.value);
  const unavailable = props.disabled || props.readOnly || (props.min !== undefined && props.max !== undefined && Number(props.min) > Number(props.max));
  const change = (direction: number) => {
    if (!input.current) return;
    if (direction > 0) input.current.stepUp();
    else input.current.stepDown();
    onValueChange(input.current.value);
  };
  const button = (direction: 1 | -1) => <button
    type="button"
    className="k-step"
    aria-label={`${direction > 0 ? "Increase" : "Decrease"} ${props["aria-label"]}`}
    aria-controls={inputId}
    disabled={unavailable || (direction > 0 ? props.max !== undefined && value >= Number(props.max) : props.min !== undefined && value <= Number(props.min))}
    onClick={() => change(direction)}
  >{direction > 0 ? "+" : "−"}</button>;
  return <span className="kin-number">
    {button(-1)}
    <input {...props} id={inputId} ref={input} type="number" onFocus={event => event.target.select()} onChange={event => onValueChange(event.target.value)} />
    {button(1)}
  </span>;
}
