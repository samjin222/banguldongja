"use client";

import { useState } from "react";
import type { CalendarType, Gender, SajuInput } from "@/lib/saju/manseryeok";
import { TWELVE_BRANCH_TIME_OPTIONS } from "@/lib/saju/policy";

type TimeInputMode = "EXACT" | "BRANCH" | "UNKNOWN";

export interface PersonFormState {
  gender: Gender | "";
  calendarType: CalendarType;
  birthDate: string;
  isLeapMonth: boolean;
  timeMode: TimeInputMode;
  exactTime: string;
  branchCode: string;
  confirmedMidnightDate: boolean;
}

// 기본값 비우기 (성별·생년월일·시각 모두 사용자가 직접 입력)
export const EMPTY_PERSON_STATE: PersonFormState = {
  gender: "",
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
  error?: string;
} {
  if (state.gender !== "M" && state.gender !== "F") {
    return { error: "성별을 선택해 주세요." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.birthDate)) {
    return { error: "생년월일을 입력해 주세요." };
  }

  const [year, month, day] = state.birthDate.split("-").map(Number);

  if (state.timeMode === "UNKNOWN") {
    return {
      input: {
        gender: state.gender,
        calendarType: state.calendarType,
        year,
        month,
        day,
        isLeapMonth: state.calendarType === "LUNAR" ? state.isLeapMonth : false,
        hour: null,
        minute: null,
        isTimeUnknown: true,
      },
    };
  }

  if (state.timeMode === "BRANCH") {
    if (!state.branchCode) {
      return { error: "태어난 12지시 시간대를 선택해 주세요." };
    }
    const found = TWELVE_BRANCH_TIME_OPTIONS.find((o) => o.code === state.branchCode);
    if (!found) {
      return { error: "유효한 12지시 시간대를 선택해 주세요." };
    }
    if (found.crossesMidnight && !state.confirmedMidnightDate) {
      return { error: "자시 날짜 확인 체크를 완료해 주세요." };
    }
    return {
      input: {
        gender: state.gender,
        calendarType: state.calendarType,
        year,
        month,
        day,
        isLeapMonth: state.calendarType === "LUNAR" ? state.isLeapMonth : false,
        hour: found.hour,
        minute: found.minute,
        isTimeUnknown: false,
      },
    };
  }

  if (!/^\d{2}:\d{2}$/.test(state.exactTime)) {
    return { error: "태어난 시각(시:분)을 입력하거나 '태어난 시 모름'을 체크해 주세요." };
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
      hour,
      minute,
      isTimeUnknown: false,
    },
  };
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
  const selectedBranch = TWELVE_BRANCH_TIME_OPTIONS.find(
    (o) => o.code === value.branchCode
  );
  const patch = (partial: Partial<PersonFormState>) =>
    onChange({ ...value, ...partial });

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
            {g === "F" ? "여성" : "남성"}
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
              {cal === "SOLAR" ? "양력" : "음력"}
            </button>
          ))}
        </div>

        <input
          type="date"
          min="1900-01-01"
          max="2050-12-31"
          value={value.birthDate}
          onChange={(e) => patch({ birthDate: e.target.value })}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white"
          required
        />

        {value.calendarType === "LUNAR" && (
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={value.isLeapMonth}
              onChange={(e) => patch({ isLeapMonth: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
            윤달(閏月) 출생이에요
          </label>
        )}
      </div>

      {/* 태어난 시각 */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            태어난 시각 (출생 당시 한국 시계 기준)
          </span>
          <label className="flex items-center gap-1.5 text-xs text-amber-300">
            <input
              type="checkbox"
              checked={value.timeMode === "UNKNOWN"}
              onChange={(e) =>
                patch({ timeMode: e.target.checked ? "UNKNOWN" : "EXACT" })
              }
              className="h-4 w-4 accent-amber-500"
            />
            태어난 시 모름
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
                정확한 시각 입력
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
                12지시로 선택
              </button>
            </div>

            {value.timeMode === "EXACT" ? (
              <div className="space-y-1">
                <input
                  type="time"
                  value={value.exactTime}
                  onChange={(e) => patch({ exactTime: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white"
                />
                <p className="text-[11px] text-slate-400">
                  * 진태양시(-32분) 및 과거 표준시·서머타임은 엔진이 자동 보정합니다.
                </p>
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
                  <option value="">시간대를 선택해 주세요</option>
                  {TWELVE_BRANCH_TIME_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label} ({opt.rangeText})
                    </option>
                  ))}
                </select>

                {selectedBranch?.crossesMidnight && (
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
                      {selectedBranch.notice} 입력한 날짜({value.birthDate || "미입력"})가 맞는지 확인했습니다.
                    </span>
                  </label>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </fieldset>
  );
}

export default function BirthInputForm({
  isCompatibility,
  onSubmit,
  submitLabel,
}: {
  isCompatibility: boolean;
  onSubmit: (payload: SajuInput | { me: SajuInput; partner: SajuInput }) => void;
  /** 버튼 문구를 바꾸고 싶을 때(예: 무료 맛보기). 생략하면 기본 문구 사용 */
  submitLabel?: string;
}) {
  const [me, setMe] = useState<PersonFormState>({ ...EMPTY_PERSON_STATE });
  const [partner, setPartner] = useState<PersonFormState>({ ...EMPTY_PERSON_STATE });
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const meRes = toSajuInput(me);
    if (!meRes.input) {
      setFormError(`본인 정보: ${meRes.error}`);
      return;
    }

    if (isCompatibility) {
      const partnerRes = toSajuInput(partner);
      if (!partnerRes.input) {
        setFormError(`상대방 정보: ${partnerRes.error}`);
        return;
      }
      onSubmit({ me: meRes.input, partner: partnerRes.input });
      return;
    }

    onSubmit(meRes.input);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PersonBirthFields title="본인 생년월일 정보" value={me} onChange={setMe} />
      {isCompatibility && (
        <PersonBirthFields
          title="상대방 생년월일 정보 (궁합)"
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
        {submitLabel ?? (isCompatibility ? "두 사람 궁합 만세력 확인하기" : "내 사주 만세력 확인하기")}
      </button>
    </form>
  );
}
