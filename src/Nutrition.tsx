import { useState } from "react";
import { Droplets, Utensils, Trash2 } from "lucide-react";
import { useToday } from "./Home";
import type { Journal, Store } from "./data";
import { bmi, displayWeight } from "./units";

export function Nutrition({ data, store }: { data: Journal; store: Store }) {
  const today = useToday();
  const [date, select] = useState(today);
  const [name, label] = useState("");
  const [calories, amount] = useState("");
  const [drink, pour] = useState("");
  const [goal, target] = useState(
    data.waterGoal ? String(data.waterGoal / 1000) : "",
  );
  const [height, change] = useState(data.height ? String(data.height) : "");
  const [busy, lock] = useState(false);
  const [message, report] = useState("");
  const meals = data.meals[date] ?? [];
  const drinks = data.water[date] ?? [];
  const total = drinks.reduce((a, b) => a + b, 0);
  const last = Object.keys(data.weights)
    .filter((day) => day <= date)
    .sort()
    .at(-1);
  async function save(patch: Partial<Journal>) {
    lock(true);
    try {
      await store.save(data, { ...data, ...patch });
      report("Saved");
      return true;
    } catch (e) {
      report(String(e));
      return false;
    } finally {
      lock(false);
    }
  }
  function water(ml: number) {
    return save({ water: { ...data.water, [date]: [...drinks, ml] } });
  }
  const decimal = (v: string) =>
    /^\d{1,4}([.,]\d{1,3})?$/.test(v) && Number(v.replace(",", ".")) > 0;
  return (
    <fieldset className="logger food" disabled={busy}>
      <small>DAILY JOURNAL</small>
      <h2>Nutrition</h2>
      <label>
        Log date
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => {
            if (e.target.value && e.target.value <= today) {
              select(e.target.value);
              report("");
            }
          }}
        />
      </label>
      <div role="status">{message}</div>
      <div className="cards nutrients">
        <section className="panel hydration">
          <h3>
            <Droplets />
            Water
          </h3>
          <div className="waterRow">
            <strong>{total / 1000} L</strong>
            {data.waterGoal && <span>of {data.waterGoal / 1000} L</span>}
          </div>
          {data.waterGoal && (
            <progress
              aria-label="Water logged"
              max={data.waterGoal}
              value={total}
            />
          )}
          <div className="quickChoices">
            {[250, 500].map((n) => (
              <button key={n} onClick={() => water(n)}>
                + {n} ml
              </button>
            ))}
          </div>
          <label>
            Custom water (ml)
            <input
              inputMode="numeric"
              value={drink}
              onChange={(e) => pour(e.target.value)}
            />
          </label>
          <button
            disabled={!/^\d{1,5}$/.test(drink) || +drink === 0}
            onClick={async () => {
              if (await water(+drink)) pour("");
            }}
          >
            Add water
          </button>
          {drinks.length > 0 && (
            <button
              onClick={() =>
                save({ water: { ...data.water, [date]: drinks.slice(0, -1) } })
              }
            >
              Undo last {drinks.at(-1)} ml
            </button>
          )}
          <label>
            Daily water goal (L)
            <input
              placeholder="Optional"
              inputMode="decimal"
              value={goal}
              onChange={(e) => target(e.target.value)}
            />
          </label>
          <button
            disabled={!!goal && !decimal(goal)}
            onClick={() =>
              save({
                waterGoal: goal
                  ? Math.round(Number(goal.replace(",", ".")) * 1000)
                  : null,
              })
            }
          >
            {goal ? "Save water goal" : "Clear water goal"}
          </button>
        </section>
        <section className="panel">
          <h3>
            <Utensils />
            Food log
          </h3>
          <div className="waterRow">
            <strong>
              {meals.reduce((sum, m) => sum + m.calories, 0)} kcal
            </strong>
            <em>Logged</em>
          </div>
          {meals.map((m, i) => (
            <article key={i}>
              <span>
                {m.name}
                <em>{m.calories} kcal</em>
              </span>
              <button
                aria-label={"Remove " + m.name}
                onClick={() => {
                  if (confirm("Remove this food entry?"))
                    save({
                      meals: {
                        ...data.meals,
                        [date]: meals.filter((_, j) => i !== j),
                      },
                    });
                }}
              >
                <Trash2 />
              </button>
            </article>
          ))}
          <label>
            Food or meal
            <input
              maxLength={80}
              value={name}
              onChange={(e) => label(e.target.value)}
            />
          </label>
          <label>
            Calories (kcal)
            <input
              inputMode="numeric"
              value={calories}
              onChange={(e) => amount(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={!name.trim() || !/^\d{1,6}$/.test(calories)}
            onClick={async () => {
              if (
                await save({
                  meals: {
                    ...data.meals,
                    [date]: [
                      ...meals,
                      { name: name.trim(), calories: +calories },
                    ],
                  },
                })
              ) {
                label("");
                amount("");
              }
            }}
          >
            Log meal
          </button>
          <em>
            These numbers reflect what you entered. Energy needs vary with
            growth and activity.
          </em>
        </section>
        <section className="panel">
          <h3>Body mass index</h3>
          <label>
            Height (cm)
            <input
              inputMode="decimal"
              value={height}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <button
            disabled={
              !!height &&
              (!decimal(height) || Number(height.replace(",", ".")) > 300)
            }
            onClick={() =>
              save({ height: height ? Number(height.replace(",", ".")) : null })
            }
          >
            {height ? "Save height" : "Clear height"}
          </button>
          {!last ? (
            <p>
              Add a weight in Progress → Body weight for this date or earlier.
            </p>
          ) : (
            data.height && (
              <>
                <h2>BMI {bmi(data.weights[last], data.height)}</h2>
                <em>
                  Based on {displayWeight(data.weights[last], data.unit)}{" "}
                  {data.unit} on {last} and your saved height.
                </em>
              </>
            )
          )}
          <p>
            For teens, BMI is interpreted using age and sex on a growth chart. A
            health professional can help interpret it alongside growth and
            training.
          </p>
        </section>
      </div>
    </fieldset>
  );
}
