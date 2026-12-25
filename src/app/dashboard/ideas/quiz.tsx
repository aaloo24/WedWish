"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormError, SubmitButton } from "@/components/form-parts";
import { CheckIcon } from "@/components/icons";
import { QUESTIONS, type Answers } from "@/lib/gift-ideas";
import { saveQuiz, type IdeaState } from "./actions";

export function Quiz({ saved }: { saved: Answers }) {
  const [state, action] = useActionState<IdeaState, FormData>(saveQuiz, {});
  const [answers, setAnswers] = useState(saved);
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Take keyboard and screen reader users to the new question.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);
  const go = (next: number) => {
    moved.current = true;
    setStep(next);
  };

  const { key, title, help, options } = QUESTIONS[step];
  const last = step === QUESTIONS.length - 1;
  const chosen = answers[key];
  const toggle = (value: string) =>
    setAnswers({ ...answers, [key]: chosen.includes(value) ? chosen.filter((item) => item !== value) : [...chosen, value] });

  return (
    <form action={action} className="grid gap-6 rounded-3xl bg-card p-5 shadow-soft sm:p-8">
      <input type="hidden" name="answers" value={JSON.stringify(answers)} />
      <div className="grid gap-2">
        <p className="font-semibold text-wine">
          Question {step + 1} of {QUESTIONS.length}
        </p>
        <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-[#f6d9cc]">
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#d8547a,#f0a24a)] transition-[width] duration-500"
            style={{ width: `${((step + 1) / QUESTIONS.length) * 100}%` }}
          />
        </div>
      </div>
      <fieldset key={key} className="popup grid min-w-0 gap-5">
        <legend className="contents">
          <h2 ref={heading} tabIndex={-1} className="text-[clamp(24px,3.4vw,34px)] outline-none">
            {title}
          </h2>
        </legend>
        <p className="-mt-3 text-soft">{help}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Object.entries(options).map(([value, { label, art }]) => (
            <label
              key={value}
              className="relative grid cursor-pointer content-start gap-1 rounded-2xl border-2 border-line bg-[#fffdfb] p-3 pb-4 text-center font-semibold transition-colors has-checked:border-wine has-checked:bg-[#ffe3e1] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sun"
            >
              <input
                type="checkbox"
                checked={chosen.includes(value)}
                onChange={() => toggle(value)}
                className="peer absolute inset-0 cursor-pointer opacity-0"
              />
              <span className="absolute top-3 right-3 hidden size-7 place-items-center rounded-full bg-wine text-white peer-checked:grid">
                <CheckIcon className="size-4" />
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element -- under 15 KB, nothing to optimise */}
              <img src={`/art/${art}.webp`} alt="" className="mx-auto h-20 w-full object-contain sm:h-24" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <FormError>{last ? state.error : ""}</FormError>
      <div className="flex justify-between gap-3">
        <button type="button" disabled={step === 0} className="button button-quiet disabled:invisible" onClick={() => go(step - 1)}>
          Back
        </button>
        {last ? (
          <SubmitButton key="finish">See our gift ideas</SubmitButton>
        ) : (
          <button key="next" type="button" className="button button-main" onClick={() => go(step + 1)}>
            {chosen.length === 0 ? "Skip" : "Next question"}
          </button>
        )}
      </div>
    </form>
  );
}
