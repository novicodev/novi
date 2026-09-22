"use client";

import type { ComponentType, SVGProps } from "react";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

type ChoiceIcon = ComponentType<SVGProps<SVGSVGElement>>;

export type VisualChoiceOption = {
  value: string;
  label: string;
  description?: string;
  icon?: ChoiceIcon;
  secondaryIcon?: ChoiceIcon;
  illustration?: boolean;
  disabled?: boolean;
};

type SharedProps = {
  id: string;
  label: string;
  options: VisualChoiceOption[];
  descriptionId?: string;
  errorId?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Compact rows are used by the private mobile onboarding flow. */
  variant?: "card" | "row";
  className?: string;
};

type SingleChoiceProps = SharedProps & {
  mode?: "single";
  value?: string;
  onValueChange: (value: string) => void;
  onBlur?: () => void;
};

type MultipleChoiceProps = SharedProps & {
  mode: "multiple";
  value: string[];
  onValueChange: (value: string[]) => void;
  onBlur?: () => void;
};

export type VisualChoiceCardsProps = SingleChoiceProps | MultipleChoiceProps;

function describedBy(descriptionId?: string, errorId?: string): string | undefined {
  return [descriptionId, errorId].filter(Boolean).join(" ") || undefined;
}

function ChoiceCard({
  control,
  option,
  selected,
  invalid,
  disabled,
  variant,
}: {
  control: React.ReactNode;
  option: VisualChoiceOption;
  selected: boolean;
  invalid: boolean;
  disabled: boolean;
  variant: "card" | "row";
}) {
  const Icon = option.icon;
  const SecondaryIcon = option.secondaryIcon;

  if (variant === "row") {
    return (
      <Card
        data-selected={selected || undefined}
        data-disabled={disabled || undefined}
        data-invalid={invalid || undefined}
        className="relative flex w-full min-h-11 flex-row items-center gap-2.5 rounded-[14px] border border-border bg-card p-2.5 shadow-none transition-[background-color,border-color,box-shadow] hover:border-foreground/45 has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 data-[selected=true]:border-primary data-[selected=true]:bg-[var(--onboarding-selected)] data-[selected=true]:ring-1 data-[selected=true]:ring-primary/25 data-[disabled=true]:pointer-events-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 data-[invalid=true]:border-destructive data-[invalid=true]:ring-1 data-[invalid=true]:ring-destructive/30"
      >
        {(Icon || SecondaryIcon) && (
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center gap-0.5 rounded-xl bg-muted text-foreground [&_svg]:size-5"
          >
            {Icon && <Icon />}
            {SecondaryIcon && <SecondaryIcon />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <CardTitle className="text-[13px] font-semibold leading-[1.45]">{option.label}</CardTitle>
          {option.description && (
            <CardDescription className="mt-0.5 text-[10px] leading-[1.45]">{option.description}</CardDescription>
          )}
        </div>
        <CardAction className="m-0 shrink-0 self-center">{control}</CardAction>
      </Card>
    );
  }

  return (
    <Card
      data-selected={selected || undefined}
      data-disabled={disabled || undefined}
      data-invalid={invalid || undefined}
      className={cn(
        "relative h-full min-h-36 min-w-0 cursor-pointer gap-3 py-4 transition-[background-color,border-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5 has-[:focus-visible]:border-ring has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 data-[selected=true]:border-primary data-[selected=true]:bg-primary/5 data-[selected=true]:ring-1 data-[selected=true]:ring-primary/25 data-[disabled=true]:pointer-events-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 data-[invalid=true]:border-destructive data-[invalid=true]:ring-1 data-[invalid=true]:ring-destructive/30",
      )}
    >
      <CardHeader className="grid min-w-0 grid-cols-[1fr_auto] gap-3">
        <div
          aria-hidden="true"
          className={cn(
            option.illustration
              ? "flex min-h-16 w-full items-center justify-center gap-2 rounded-xl bg-muted text-muted-foreground transition-colors [&_svg]:size-8"
              : "flex size-11 items-center justify-center gap-0.5 rounded-xl bg-muted text-muted-foreground transition-colors [&_svg]:size-5",
            selected && "bg-primary text-primary-foreground",
          )}
        >
          {Icon && <Icon />}
          {SecondaryIcon && <SecondaryIcon />}
        </div>
        <CardAction>{control}</CardAction>
        <CardTitle className="col-span-2 break-words text-base">{option.label}</CardTitle>
      </CardHeader>
      {option.description && (
        <CardContent>
          <CardDescription className="leading-5">{option.description}</CardDescription>
        </CardContent>
      )}
    </Card>
  );
}

export function VisualChoiceCards(props: VisualChoiceCardsProps) {
  const ariaDescribedBy = describedBy(props.descriptionId, props.errorId);
  const variant = props.variant ?? "card";
  const gridClassName = cn(
    variant === "row" ? "grid w-full min-w-0 grid-cols-1 gap-2" : "grid w-full min-w-0 grid-cols-1 gap-3 min-[350px]:grid-cols-2",
    props.className,
  );

  if (props.mode === "multiple") {
    return (
      <div
        role="group"
        aria-label={props.label}
        aria-describedby={ariaDescribedBy}
        className={gridClassName}
        data-slot="visual-choice-cards"
        data-mode="multiple"
      >
        {props.options.map((option, index) => {
          const optionId = `${props.id}-option-${index}`;
          const selected = props.value.includes(option.value);
          const isDisabled = Boolean(props.disabled || option.disabled);
          return (
            <FieldLabel key={option.value} htmlFor={optionId} className="h-full w-full min-w-0">
              <ChoiceCard
                option={option}
                selected={selected}
                invalid={Boolean(props.invalid)}
                disabled={isDisabled}
                variant={variant}
                control={
                  <Checkbox
                    id={optionId}
                    name={props.id}
                    value={option.value}
                    checked={selected}
                    disabled={isDisabled}
                    aria-invalid={props.invalid || undefined}
                    onBlur={props.onBlur}
                    onCheckedChange={(checked) => {
                      const next = checked
                        ? [...new Set([...props.value, option.value])]
                        : props.value.filter((value) => value !== option.value);
                      props.onValueChange(next);
                    }}
                  />
                }
              />
            </FieldLabel>
          );
        })}
      </div>
    );
  }

  return (
    <RadioGroup
      value={props.value ?? ""}
      onValueChange={props.onValueChange}
      aria-label={props.label}
      aria-describedby={ariaDescribedBy}
      aria-invalid={props.invalid || undefined}
      disabled={props.disabled}
      className={gridClassName}
      data-slot="visual-choice-cards"
      data-mode="single"
    >
      {props.options.map((option, index) => {
        const optionId = `${props.id}-option-${index}`;
        const selected = props.value === option.value;
        const isDisabled = Boolean(props.disabled || option.disabled);
        return (
          <FieldLabel key={option.value} htmlFor={optionId} className="h-full w-full min-w-0">
            <ChoiceCard
              option={option}
              selected={selected}
              invalid={Boolean(props.invalid)}
              disabled={isDisabled}
              variant={variant}
              control={
                <RadioGroupItem
                  id={optionId}
                  value={option.value}
                  disabled={isDisabled}
                  aria-invalid={props.invalid || undefined}
                  onBlur={props.onBlur}
                />
              }
            />
          </FieldLabel>
        );
      })}
    </RadioGroup>
  );
}
