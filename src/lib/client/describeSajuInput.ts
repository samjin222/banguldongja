// src/lib/client/describeSajuInput.ts — 입력한 생년월일시를 화면용 한 줄 요약으로
import type { SajuInput } from "@/lib/saju/manseryeok";
import type { Messages } from "@/lib/i18n/messages";

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function describeSajuInput(input: SajuInput, t: Messages): string {
  const cal =
    input.calendarType === "LUNAR"
      ? input.isLeapMonth
        ? t.home.order.calendarLunarLeap
        : t.home.order.calendarLunar
      : t.home.order.calendarSolar;
  const when = `${cal} ${input.year}.${pad2(input.month)}.${pad2(input.day)}`;
  const who = input.gender === "F" ? t.home.order.genderFemale : t.home.order.genderMale;
  const time = input.isTimeUnknown
    ? t.home.order.timeUnknown
    : `${pad2(input.hour ?? 0)}:${pad2(input.minute ?? 0)}`;
  return `${when} · ${who} · ${time}`;
}
