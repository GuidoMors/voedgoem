export function RecipeStack({ ingredients, size = 34 }: { ingredients: string[]; size?: number }) {
  const step = size * (1 / 4 + 1 / (4 * Math.max(1, ingredients.length)));
  return (
    <span
      className="cookaloor-recipe-ingredients"
      style={{ height: size + Math.max(0, ingredients.length - 1) * step, width: size }}
    >
      {ingredients.map((ingredient, index) => (
        <img
          key={`${ingredient}-${index}`}
          src={`/cookaloor/ingredients/${ingredient}.png`}
          alt={ingredient}
          style={{ bottom: index * step, zIndex: index + 1, width: size, height: size }}
        />
      ))}
    </span>
  );
}
