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
}: {
  control: React.ReactNode;
  option: VisualChoiceOption;
  selected: boolean;
  invalid: boolean;
  disabled: boolean;
}) {
  const Icon = option.icon;
  const SecondaryIcon = option.secondaryIcon;

  return (
    <Card
      data-selected={selected || undefined}
      data-disabled={disabled || undefined}
      data-invalid={invalid || undefined}
      className={cn(
        "relative h-full min-h-36 min-w-0 cursor-pointer gap-3 py-4 transition-[background-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 data-[selected=true]:bg-primary/5 data-[selected=true]:ring-2 data-[selected=true]:ring-primary data-[disabled=true]:pointer-events-none data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-50 data-[invalid=true]:ring-destructive/50",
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
  const gridClassName = cn("grid w-full min-w-0 grid-cols-1 gap-3 min-[350px]:grid-cols-2", props.className);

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
