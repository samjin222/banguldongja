"use client";

import { useMemo, useState } from "react";
import type { CalendarType, Gender, SajuInput } from "@/lib/saju/manseryeok";
import {
  BIRTH_REGIONS,
  DEFAULT_BIRTH_REGION,
  TWELVE_BRANCH_TIME_OPTIONS,
  formatSolarCorrection,
  previewKoreaDst,
} from "@/lib/saju/policy";
import type { KoreaDstMatch } from "@/lib/saju/koreaDst";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDstPeriodShort } from "@/lib/i18n/saju-terms";
import type { Messages } from "@/lib/i18n/messages";
import type { PersonFormDraft } from "@/lib/client/sajuStorage";

type TimeInputMode = "EXACT" | "BRANCH" | "UNKNOWN";
type FormErrorKey = keyof Messages["form"]["errors"];
type BranchCode = keyof Messages["form"]["branches"];

/** 폼 상태 모양 — 저장 유틸(sajuStorage)과 같은 기준 타입을 공유한다 */
export type PersonFormState = PersonFormDraft;

/** 숫자만 입력(예: 19751025)해도 YYYY-MM-DD(1975-10-25)로 자동 하이픈 정리 */
function formatBirthDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

// 기본값 비우기 (성별·생년월일·시각 모두 사용자가 직접 입력)
export const EMPTY_PERSON_STATE: PersonFormState = {
  gender: "",
  birthRegion: DEFAULT_BIRTH_REGION,
  calendarType: "SOLAR",
  birthDate: "",
  isLeapMonth: false,
  timeMode: "EXACT",
  exactTime: "",
  branchCode: "",
  confirmedMidnightDate: false,
};

export function toSajuInput(state: PersonFormState): {
  input?: SajuInput;
  errorKey?: FormErrorKey;
} {
  if (state.gender !== "M" && state.gender !== "F") {
    return { errorKey: "gender" };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.birthDate)) {
    return { errorKey: "birthDate" };
  }

  const [year, month, day] = state.birthDate.split("-").map(Number);
  const birthRegion = state.birthRegion ?? DEFAULT_BIRTH_REGION;

  if (state.timeMode === "UNKNOWN") {
    return {
      input: {
        gender: state.gender,
        calendarType: state.calendarType,
        year,
        month,
        day,
        isLeapMonth: state.calendarType === "LUNAR" ? state.isLeapMonth : false,
        birthRegion,
        hour: null,
        minute: null,
        isTimeUnknown: true,
      },
    };
  }

  if (state.timeMode === "BRANCH") {
    if (!state.branchCode) {
      return { errorKey: "branchRequired" };
    }
    const found = TWELVE_BRANCH_TIME_OPTIONS.find((o) => o.code === state.branchCode);
    if (!found) {
      return { errorKey: "branchInvalid" };
    }
    if (found.crossesMidnight && !state.confirmedMidnightDate) {
      return { errorKey: "midnightConfirm" };
    }
    return {
      input: {
        gender: state.gender,
        calendarType: state.calendarType,
        year,
        month,
        day,
        isLeapMonth: state.calendarType === "LUNAR" ? state.isLeapMonth : false,
        birthRegion,
        hour: found.hour,
        minute: found.minute,
        isTimeUnknown: false,
      },
    };
  }

  if (!/^\d{2}:\d{2}$/.test(state.exactTime)) {
    return { errorKey: "timeRequired" };
  }
  const [hour, minute] = state.exactTime.split(":").map(Number);

  return {
    input: {
      gender: state.gender,
      calendarType: state.calendarType,
      year,
      month,
      day,
      isLeapMonth: state.calendarType === "LUNAR" ? state.isLeapMonth : false,
      birthRegion,
      hour,
      minute,
      isTimeUnknown: false,
    },
  };
}

/** 입력 중인 생년월일시가 과거 한국 서머타임 기간에 해당하는지 미리 판별(폼 안내 배지용) */
function computeDstPreview(state: PersonFormState): KoreaDstMatch | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.birthDate)) return null;
  const [year, month, day] = state.birthDate.split("-").map(Number);
  let hour: number | null = null;
  let minute: number | null = null;
  let isTimeUnknown = false;

  if (state.timeMode === "UNKNOWN") {
    isTimeUnknown = true;
  } else if (state.timeMode === "BRANCH") {
    const opt = TWELVE_BRANCH_TIME_OPTIONS.find((o) => o.code === state.branchCode);
    if (!opt) return null;
    hour = opt.hour;
    minute = opt.minute;
  } else {
    if (!/^\d{2}:\d{2}$/.test(state.exactTime)) return null;
    [hour, minute] = state.exactTime.split(":").map(Number);
  }

  const match = previewKoreaDst(
    state.calendarType,
    year,
    month,
    day,
    hour,
    minute,
    isTimeUnknown,
    state.isLeapMonth
  );
  return match.period ? match : null;
}

export function PersonBirthFields({
  title,
  value,
  onChange,
}: {
  title: string;
  value: PersonFormState;
  onChange: (next: PersonFormState) => void;
}) {
  const { locale, t, format } = useI18n();
  const hourPlaceholder =
    locale === "en" ? "Select hour" : locale === "ja" ? "生まれた時を選択" : "태어난 시 선택";
  const birthDatePlaceholder =
    locale === "en"
      ? "YYYYMMDD (e.g. 19900515)"
      : locale === "ja"
        ? "数字8桁（例：19900515）"
        : "숫자 8자리 입력 (예: 19751025)";
  const birthDateHint =
    locale === "en"
      ? "Type 8 digits — dashes are added automatically."
      : locale === "ja"
        ? "数字8桁で入力するとハイフンが自動で入ります。"
        : "숫자만 8자리 누르시면 하이픈(-)이 자동으로 들어가요.";
  const formatHourOption = (h: number) => {
    const pad = String(h).padStart(2, "0");
    if (locale === "en") {
      const h12 = h % 12 === 0 ? 12 : h % 12;
      const ampm = h < 12 ? "AM" : "PM";
      return `${pad}:00 (${h12} ${ampm})`;
    }
    if (locale === "ja") {
      return `${pad}時 (${h < 12 ? "午前" : "午後"} ${h % 12 === 0 ? 12 : h % 12}時)`;
    }
    return `${pad}시 (${h < 12 ? "오전" : "오후"} ${h % 12 === 0 ? 12 : h % 12}시)`;
  };
  const selectedBranch = TWELVE_BRANCH_TIME_OPTIONS.find(
    (o) => o.code === value.branchCode
  );
  const selectedBranchText = selectedBranch
    ? t.form.branches[selectedBranch.code as BranchCode]
    : undefined;
  const patch = (partial: Partial<PersonFormState>) =>
    onChange({ ...value, ...partial });

  const dstPreview = useMemo(() => computeDstPreview(value), [value]);
  const dstPeriodText =
    dstPreview?.period ? formatDstPeriodShort(dstPreview.period, locale) : "";
  let dstNotice: string | null = null;
  if (dstPreview?.period) {
    if (dstPreview.dateOnly) {
      dstNotice = dstPreview.inPeriod
        ? format(t.form.dstDetectedUnknown, { period: dstPeriodText })
        : null;
    } else if (dstPreview.applied) {
      dstNotice = format(t.form.dstDetected, { period: dstPeriodText });
    } else if (dstPreview.boundary) {
      dstNotice = format(t.form.dstDetectedBoundary, { period: dstPeriodText });
    }
  }

  return (
    <fieldset className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
      <legend className="px-2 text-sm font-bold text-amber-300">{title}</legend>

      {/* 성별 */}
      <div className="grid grid-cols-2 gap-2">
        {(["F", "M"] as const).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => patch({ gender: g })}
            className={`rounded-xl py-2.5 text-sm font-semibold transition ${
              value.gender === g
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            {g === "F" ? t.form.female : t.form.male}
          </button>
        ))}
      </div>

      {/* 양력 / 음력 */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          {(["SOLAR", "LUNAR"] as const).map((cal) => (
            <button
              key={cal}
              type="button"
              onClick={() =>
                patch({
                  calendarType: cal,
                  isLeapMonth: cal === "SOLAR" ? false : value.isLeapMonth,
                })
              }
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                value.calendarType === cal
                  ? "bg-slate-700 text-amber-300 ring-1 ring-amber-400/60"
                  : "bg-slate-800/70 text-slate-400"
              }`}
            >
              {cal === "SOLAR" ? t.form.solar : t.form.lunar}
            </button>
          ))}
        </div>

        <input
          type="text"
          inputMode="numeric"
          autoComplete="bday"
          data-testid="birth-date-input"
          placeholder={birthDatePlaceholder}
          maxLength={10}
          pattern="\d{4}-\d{2}-\d{2}"
          value={value.birthDate}
          onChange={(e) => patch({ birthDate: formatBirthDateInput(e.target.value) })}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm tracking-wide text-white placeholder:text-slate-500"
          required
        />
        <p className="text-[11px] text-slate-400">{birthDateHint}</p>

        {value.calendarType === "LUNAR" && (
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={value.isLeapMonth}
              onChange={(e) => patch({ isLeapMonth: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
            {t.form.leapMonth}
          </label>
        )}
      </div>

      {/* 출생지 (v3.10 — 지역 경도에 맞춰 진태양시 보정) */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-300">
          {t.form.birthRegionLabel}
        </label>
        <select
          aria-label={t.form.birthRegionLabel}
          data-testid="birth-region-select"
          value={value.birthRegion ?? DEFAULT_BIRTH_REGION}
          onChange={(e) => patch({ birthRegion: e.target.value as PersonFormState["birthRegion"] })}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white"
        >
          {BIRTH_REGIONS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.names[locale]} ({formatSolarCorrection(r.correctionMinutes, null, locale)})
            </option>
          ))}
        </select>
        <p className="text-[11px] text-slate-400">{t.form.birthRegionNote}</p>
      </div>

      {/* 태어난 시각 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300">{t.form.timeLabel}</span>
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-amber-300">
            <input
              type="checkbox"
              checked={value.timeMode === "UNKNOWN"}
              onChange={(e) =>
                patch({ timeMode: e.target.checked ? "UNKNOWN" : "EXACT" })
              }
              className="h-4 w-4 accent-amber-500"
            />
            {t.form.timeUnknown}
          </label>
        </div>

        {value.timeMode !== "UNKNOWN" && (
          <>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => patch({ timeMode: "EXACT" })}
                className={`rounded-lg px-3 py-1.5 font-medium ${
                  value.timeMode === "EXACT"
                    ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {t.form.exactMode}
              </button>
              <button
                type="button"
                onClick={() =>
                  patch({ timeMode: "BRANCH", confirmedMidnightDate: false })
                }
                className={`rounded-lg px-3 py-1.5 font-medium ${
                  value.timeMode === "BRANCH"
                    ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {t.form.branchMode}
              </button>
            </div>

            {value.timeMode === "EXACT" ? (
              <div className="space-y-1">
                <select
                  value={value.exactTime}
                  onChange={(e) => patch({ exactTime: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white"
                >
                  <option value="">{hourPlaceholder}</option>
                  {Array.from({ length: 24 }, (_, h) => {
                    const val = `${String(h).padStart(2, "0")}:00`;
                    return (
                      <option key={val} value={val}>
                        {formatHourOption(h)}
                      </option>
                    );
                  })}
                </select>
                <p className="text-[11px] text-slate-400">{t.form.exactNote}</p>
              </div>
            ) : (
              <div className="space-y-2">
                <select
                  value={value.branchCode}
                  onChange={(e) =>
                    patch({
                      branchCode: e.target.value,
                      confirmedMidnightDate: false,
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white"
                >
                  <option value="">{t.form.branchPlaceholder}</option>
                  {TWELVE_BRANCH_TIME_OPTIONS.map((opt) => {
                    const text = t.form.branches[opt.code as BranchCode];
                    return (
                      <option key={opt.code} value={opt.code}>
                        {format(t.form.branchOption, {
                          label: text?.label ?? opt.label,
                          range: text?.range ?? opt.rangeText,
                        })}
                      </option>
                    );
                  })}
                </select>

                {selectedBranch?.crossesMidnight && selectedBranchText?.notice && (
                  <label className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-5 text-amber-200">
                    <input
                      type="checkbox"
                      checked={value.confirmedMidnightDate}
                      onChange={(e) =>
                        patch({ confirmedMidnightDate: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 accent-amber-500"
                    />
                    <span>
                      {format(t.form.midnightConfirm, {
                        notice: selectedBranchText.notice,
                        date: value.birthDate || t.common.notEntered,
                      })}
                    </span>
                  </label>
                )}
              </div>
            )}
          </>
        )}

        {dstNotice && (
          <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-[11px] font-medium leading-5 text-amber-200">
            {dstNotice}
          </p>
        )}
      </div>

      {/* 신뢰 포인트: 과거 서머타임·진태양시 자동 보정 배지 */}
      <p className="flex items-center gap-1.5 rounded-xl border border-amber-400/20 bg-slate-950/60 px-3 py-2 text-[11px] font-medium text-amber-200/90">
        <span aria-hidden="true" className="text-amber-300">
          ✓
        </span>
        <span>{t.form.dstTrustBadge}</span>
      </p>
    </fieldset>
  );
}

export default function BirthInputForm({
  isCompatibility,
  onSubmit,
  submitLabel,
  initialMe,
  initialPartner,
}: {
  isCompatibility: boolean;
  onSubmit: (payload: SajuInput | { me: SajuInput; partner: SajuInput }) => void;
  /** 버튼 문구를 바꾸고 싶을 때(예: 무료 맛보기). 생략하면 기본 문구 사용 */
  submitLabel?: string;
  /** 저장해 둔 생년월일로 폼을 미리 채울 때(v3.6 페이지 분리) */
  initialMe?: PersonFormDraft;
  initialPartner?: PersonFormDraft;
}) {
  const { t, format } = useI18n();
  const [me, setMe] = useState<PersonFormState>({ ...EMPTY_PERSON_STATE, ...(initialMe ?? {}) });
  const [partner, setPartner] = useState<PersonFormState>({
    ...EMPTY_PERSON_STATE,
    ...(initialPartner ?? {}),
  });
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const meRes = toSajuInput(me);
    if (!meRes.input) {
      setFormError(
        format(t.form.errorPrefixSelf, {
          error: t.form.errors[meRes.errorKey ?? "gender"],
        })
      );
      return;
    }

    if (isCompatibility) {
      const partnerRes = toSajuInput(partner);
      if (!partnerRes.input) {
        setFormError(
          format(t.form.errorPrefixPartner, {
            error: t.form.errors[partnerRes.errorKey ?? "gender"],
          })
        );
        return;
      }
      onSubmit({ me: meRes.input, partner: partnerRes.input });
      return;
    }

    onSubmit(meRes.input);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PersonBirthFields title={t.form.selfTitle} value={me} onChange={setMe} />
      {isCompatibility && (
        <PersonBirthFields
          title={t.form.partnerTitle}
          value={partner}
          onChange={setPartner}
        />
      )}
      {formError && (
        <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-center text-xs font-medium text-rose-300">
          {formError}
        </p>
      )}
      <button
        type="submit"
        className="w-full rounded-2xl bg-amber-500 py-3.5 text-sm font-bold text-slate-950"
      >
        {submitLabel ??
          (isCompatibility
            ? t.form.submitCompatibilityDefault
            : t.form.submitSingleDefault)}
      </button>
    </form>
  );
}
