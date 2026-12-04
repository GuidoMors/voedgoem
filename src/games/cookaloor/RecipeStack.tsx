export function RecipeStack({ ingredients }: { ingredients: string[] }) {
  const size = 34;
  const step = size * (1 / 4 + 1 / (4 * Math.max(1, ingredients.length)));
  return (
    <div
      className="cookaloor-recipe-ingredients"
      style={{ height: size + Math.max(0, ingredients.length - 1) * step }}
    >
      {ingredients.map((ingredient, index) => (
        <img
          key={`${ingredient}-${index}`}
          src={`/cookaloor/ingredients/${ingredient}.png`}
          alt={ingredient}
          style={{ bottom: index * step, zIndex: index + 1 }}
        />
      ))}
    </div>
  );
}
