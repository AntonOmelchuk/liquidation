import { TRADE_SIDE } from "@liquidation/domain/trades/constants";
import { useLocale } from "../messages.ts";
import { SelectField } from "./select-field.tsx";
import type { TradeSideFieldProps } from "./types.ts";

export function TradeSideField({
  value,
  optional = false,
  onChange,
}: TradeSideFieldProps) {
  const { t } = useLocale();
  return (
    <SelectField
      label={t.side}
      name="direction"
      defaultValue={value ?? (optional ? "" : TRADE_SIDE.LONG)}
      onChange={onChange}
    >
      {optional && <option value="">{t.unspecified}</option>}
      <option value={TRADE_SIDE.LONG}>{t.long}</option>
      <option value={TRADE_SIDE.SHORT}>{t.short}</option>
    </SelectField>
  );
}
