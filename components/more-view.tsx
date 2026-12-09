"use client";

import { useEffect, useRef, useState } from "react";
import { PHASES, RULE } from "../lib/copy";
import { dateLabel } from "../lib/rules";
import type { LifeState, Profile } from "../lib/types";

type PhasePatch = {
  fuelOn?: boolean;
  mealsOn?: boolean;
  sleepOn?: boolean;
  gymOn?: boolean;
};

export function MoreView({
  state,
  pending,
  onPhases,
  onProfile,
  onMachine,
  onRemoveMachine,
  onWorkout,
  onRemoveWorkout,
}: {
  state: LifeState;
  pending: boolean;
  onPhases: (patch: PhasePatch) => void;
  onProfile: (draft: ProfileDraft) => void;
  onMachine: (name: string, note: string) => void;
  onRemoveMachine: (id: string) => void;
  onWorkout: (label: string, minutes: string, note: string) => void;
  onRemoveWorkout: (id: string) => void;
}) {
  return (
    <section className="panel">
      <h2>The plan</h2>
      <p className="quiet">Week 1 only asks for water and a walk. Turn the rest on when you want them, not before.</p>
      {state.suggestFuel ? <p className="note">The first week has enough done days to start fuel, if you want.</p> : null}
      <ol className="phases">
        {PHASES.map((phase) => (
          <li key={phase.key} className="phase">
            <p className="n">{phase.key === "now" ? "Now" : `Step ${phase.n}`}</p>
            <h3>{phase.title}</h3>
            <p>{phase.detail}</p>
            {phase.key === "fuel" ? (
              <Switch
                name="Whey and creatine"
                checked={state.profile.fuelOn}
                pending={pending}
                onChange={(fuelOn) => onPhases({ fuelOn })}
              />
            ) : null}
            {phase.key === "meals" ? (
              <Switch
                name="Healthier meals"
                checked={state.profile.mealsOn}
                pending={pending}
                onChange={(mealsOn) => onPhases({ mealsOn })}
              />
            ) : null}
            {phase.key === "gym" ? (
              <Switch
                name="Home gym"
                checked={state.profile.gymOn}
                pending={pending}
                onChange={(gymOn) => onPhases({ gymOn })}
              />
            ) : null}
            {phase.key === "sleep" ? (
              <Switch
                name="Sleep and wind-down"
                checked={state.profile.sleepOn}
                pending={pending}
                onChange={(sleepOn) => onPhases({ sleepOn })}
              />
            ) : null}
          </li>
        ))}
      </ol>

      {state.profile.gymOn ? (
        <Gym
          state={state}
          pending={pending}
          onMachine={onMachine}
          onRemoveMachine={onRemoveMachine}
          onWorkout={onWorkout}
          onRemoveWorkout={onRemoveWorkout}
        />
      ) : null}

      <h2>Your numbers</h2>
      <p className="quiet">Filled in from the week-1 notes. Change anything that's wrong.</p>
      <ProfileForm profile={state.profile} pending={pending} onSave={onProfile} />
      <p className="rule">{RULE}</p>
      <p className="fine">Not medical advice. This book only remembers what you tick.</p>
    </section>
  );
}

function Switch({
  name,
  checked,
  pending,
  onChange,
}: {
  name: string;
  checked: boolean;
  pending: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="switch"
      role="switch"
      aria-checked={checked}
      aria-label={`${name}, ${checked ? "on" : "off"}`}
      disabled={pending}
      onClick={() => onChange(!checked)}
    >
      <span>{checked ? "On" : "Off"}</span>
      <span className="knob" aria-hidden="true">
        <i />
      </span>
    </button>
  );
}

type ProfileDraft = {
  preferredName: string;
  heightCm: string;
  startWeightKg: string;
  startWeightOn: string;
  goalWeightKg: string;
  weddingOn: string;
  deskHours: string;
};

function draftFrom(profile: Profile): ProfileDraft {
  return {
    preferredName: profile.preferredName,
    heightCm: profile.heightCm == null ? "" : String(profile.heightCm),
    startWeightKg: profile.startWeightKg == null ? "" : String(profile.startWeightKg),
    startWeightOn: profile.startWeightOn ?? "",
    goalWeightKg: profile.goalWeightKg == null ? "" : String(profile.goalWeightKg),
    weddingOn: profile.weddingOn ?? "",
    deskHours: profile.deskHours == null ? "" : String(profile.deskHours),
  };
}

function ProfileForm({
  profile,
  pending,
  onSave,
}: {
  profile: Profile;
  pending: boolean;
  onSave: (draft: ProfileDraft) => void;
}) {
  const key = JSON.stringify(draftFrom(profile));
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const [draft, setDraft] = useState(() => draftFrom(profile));
  useEffect(() => {
    setDraft(draftFrom(profileRef.current));
  }, [key]);

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <label className="field">
        <span>What should the greeting call you?</span>
        <input
          type="text"
          maxLength={40}
          value={draft.preferredName}
          disabled={pending}
          onChange={(event) => setDraft({ ...draft, preferredName: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Height (cm)</span>
        <input
          inputMode="decimal"
          value={draft.heightCm}
          disabled={pending}
          onChange={(event) => setDraft({ ...draft, heightCm: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Starting weight (kg)</span>
        <input
          inputMode="decimal"
          value={draft.startWeightKg}
          disabled={pending}
          onChange={(event) => setDraft({ ...draft, startWeightKg: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Starting weight date</span>
        <input
          type="date"
          value={draft.startWeightOn}
          disabled={pending}
          onChange={(event) => setDraft({ ...draft, startWeightOn: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Goal weight (kg), optional</span>
        <input
          inputMode="decimal"
          value={draft.goalWeightKg}
          disabled={pending}
          onChange={(event) => setDraft({ ...draft, goalWeightKg: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Wedding day</span>
        <input
          type="date"
          value={draft.weddingOn}
          disabled={pending}
          onChange={(event) => setDraft({ ...draft, weddingOn: event.target.value })}
        />
      </label>
      <p className="fine">Late March was the plan. Change the day if you have it.</p>
      <label className="field">
        <span>Desk hours</span>
        <input
          inputMode="decimal"
          value={draft.deskHours}
          disabled={pending}
          onChange={(event) => setDraft({ ...draft, deskHours: event.target.value })}
        />
      </label>
      <button type="submit" className="btn" disabled={pending}>
        Save numbers
      </button>
    </form>
  );
}

function Gym({
  state,
  pending,
  onMachine,
  onRemoveMachine,
  onWorkout,
  onRemoveWorkout,
}: {
  state: LifeState;
  pending: boolean;
  onMachine: (name: string, note: string) => void;
  onRemoveMachine: (id: string) => void;
  onWorkout: (label: string, minutes: string, note: string) => void;
  onRemoveWorkout: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [label, setLabel] = useState("");
  const [minutes, setMinutes] = useState("");
  const [workoutNote, setWorkoutNote] = useState("");

  return (
    <div>
      <h2>Home gym</h2>
      <p className="quiet">A name is enough. You can add a photo later, in your head or otherwise.</p>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          onMachine(name, note);
          setName("");
          setNote("");
        }}
      >
        <label className="field">
          <span>Machine</span>
          <input type="text" required maxLength={40} value={name} disabled={pending} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field">
          <span>What you'll use it for</span>
          <input type="text" maxLength={120} value={note} disabled={pending} onChange={(event) => setNote(event.target.value)} />
        </label>
        <button type="submit" className="btn" disabled={pending}>
          Add machine
        </button>
      </form>
      {state.machines.map((machine) => (
        <div key={machine.id} className="machine">
          <p>
            {machine.name}
            {machine.note ? <small> · {machine.note}</small> : null}
          </p>
          <button type="button" className="btn-ghost" disabled={pending} onClick={() => onRemoveMachine(machine.id)}>
            Remove
          </button>
        </div>
      ))}

      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          onWorkout(label, minutes, workoutNote);
          setLabel("");
          setMinutes("");
          setWorkoutNote("");
        }}
      >
        <label className="field">
          <span>What you did</span>
          <input type="text" required maxLength={80} value={label} disabled={pending} onChange={(event) => setLabel(event.target.value)} />
        </label>
        <label className="field">
          <span>Minutes</span>
          <input
            inputMode="numeric"
            required
            value={minutes}
            disabled={pending}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Note</span>
          <input
            type="text"
            maxLength={280}
            value={workoutNote}
            disabled={pending}
            onChange={(event) => setWorkoutNote(event.target.value)}
          />
        </label>
        <button type="submit" className="btn" disabled={pending}>
          Log workout
        </button>
      </form>
      {state.workouts.map((workout) => (
        <div key={workout.id} className="workout">
          <p>
            {workout.label}
            <small>
              {" "}
              · {workout.minutes} min · {dateLabel(workout.day)}
            </small>
          </p>
          <button type="button" className="btn-ghost" disabled={pending} onClick={() => onRemoveWorkout(workout.id)}>
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
