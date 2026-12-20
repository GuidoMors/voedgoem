import { useState } from "react";
import { RecipeStack } from "./RecipeStack";
import type { CookaloorRecipe, CookaloorSnapshot } from "./types";

type OrdersSnapshot = Pick<CookaloorSnapshot, "mode" | "recipes" | "trayMeals">;

const FULL_TIME = 120;
const INGREDIENT_NAMES: Record<string, string> = {
  bun: "Bun", cabbage: "Cabbage", cabbage_chopped: "Chopped cabbage", cheese: "Whole cheese", cheese_chopped: "Chopped cheese",
  cucumber: "Whole cucumber", cucumber_chopped: "Chopped cucumber", fries: "Fries", ketchup: "Ketchup", meat: "Raw meat",
  meat_cooked: "Fried meat", potato: "Potato", potato_chopped: "Chopped potato", salad: "Salad", sausage: "Raw sausage",
  sausage_cooked: "Fried sausage", tomato: "Whole tomato", tomato_chopped: "Chopped tomato"
};

// Orders that are about to expire stand out.
export function recipeUrgency(timer: number) {
  return timer <= 10 ? " critical" : timer <= 30 ? " urgent" : "";
}

function completedIds(snapshot: OrdersSnapshot) {
  if (snapshot.mode !== "impasta") return new Set<string>();
  return new Set(snapshot.trayMeals.flatMap(meal => meal.completedRecipeId ? [meal.completedRecipeId] : []));
}

function OrderTicket({ recipe, snapshot, completed, size }: {
  recipe: CookaloorRecipe; snapshot: OrdersSnapshot; completed: boolean; size: number;
}) {
  const timed = snapshot.mode !== "impasta";
  return (
    <span className="ck-ticket-edge">
      <span className={`cookaloor-recipe${snapshot.mode === "versus" ? ` team-${recipe.team}` : ""}${timed ? recipeUrgency(recipe.timer) : ""}`}>
        {timed && <>
          <span className="cookaloor-recipe-timer">{recipe.timer}s</span>
          <span className="ck-time-left" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, recipe.timer / FULL_TIME * 100))}%` }} /></span>
        </>}
        <RecipeStack ingredients={recipe.ingredients} size={size} />
        <em className="cookaloor-recipe-name">{recipe.name}</em>
        {completed && <img className="cookaloor-recipe-completed" src="/cookaloor/effects/submit/submitgood.png" alt="Recipe completed" />}
      </span>
    </span>
  );
}

// The sidebar: tickets hang two to a rail. In versus, Red has the left side and Blue the right.
export function OrderRails({ snapshot, size }: { snapshot: OrdersSnapshot; size: number }) {
  const completed = completedIds(snapshot);
  const { recipes } = snapshot;
  let slots: (CookaloorRecipe | undefined)[] = recipes;
  if (snapshot.mode === "versus") {
    const red = recipes.filter(recipe => recipe.team === 1);
    const blue = recipes.filter(recipe => recipe.team === 2);
    slots = Array.from({ length: Math.max(red.length, blue.length) }, (_, index) => [red[index], blue[index]]).flat();
  } else if (recipes.length % 2) slots = [...recipes, undefined];
  return (
    <section className="ck-orders" aria-label="Orders">
      {slots.map((recipe, index) => <div className="ck-slot" key={recipe?.id ?? `empty-${index}`}>
        {recipe && <OrderTicket recipe={recipe} snapshot={snapshot} completed={completed.has(recipe.id)} size={size} />}
      </div>)}
    </section>
  );
}

// Phones: one rail with small tickets over the kitchen. Tapping a ticket shows what goes on the plate.
// In versus your own team's orders come first.
export function OrderStrip({ snapshot, team }: { snapshot: OrdersSnapshot; team?: 1 | 2 }) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const completed = completedIds(snapshot);
  const recipes = snapshot.mode === "versus" && team
    ? [...snapshot.recipes.filter(recipe => recipe.team === team), ...snapshot.recipes.filter(recipe => recipe.team !== team)]
    : snapshot.recipes;
  const picked = recipes.find(recipe => recipe.id === pickedId);
  return <>
    <section className="ck-order-strip" aria-label="Orders">
      <div className="ck-order-scroll">
        {recipes.map(recipe =>
          <button type="button" key={recipe.id} aria-pressed={recipe.id === pickedId}
            aria-label={`${recipe.name}${snapshot.mode === "impasta" ? "" : `, ${recipe.timer} seconds left`}${completed.has(recipe.id) ? ", completed" : ""}`}
            onClick={() => setPickedId(current => current === recipe.id ? null : recipe.id)}>
            <OrderTicket recipe={recipe} snapshot={snapshot} completed={completed.has(recipe.id)} size={38} />
          </button>)}
      </div>
    </section>
    {picked && <section className="ck-order-details" aria-label={`Ingredients of ${picked.name}`}>
      <div><strong>{picked.name}</strong>
        <button type="button" className="ck-icon-button" aria-label="Close" onClick={() => setPickedId(null)}>✕</button></div>
      <ol>
        {[...picked.ingredients].reverse().map((ingredient, index) => <li key={index}>
          <img src={`/cookaloor/ingredients/${ingredient}.png`} alt="" />{INGREDIENT_NAMES[ingredient] ?? ingredient.replace(/_/g, " ")}
        </li>)}
      </ol>
    </section>}
  </>;
}
