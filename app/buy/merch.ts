import merch from "@/public/bandcamp/merch.json";

// Test data: everything on Vulvatorious's Bandcamp (scripts/bandcamp-merch.ts).
export const products = merch;

export type Product = (typeof products)[number];

export const findProduct = (slug: string) =>
  products.find((p) => p.slug === slug);

export const isSoldOut = (product: Product) => product.quantityAvailable === 0;

// Danish style: "200,-" for whole kroner, "219,95" otherwise.
export const formatPrice = (price: number) =>
  Number.isInteger(price)
    ? `${price},-`
    : price.toLocaleString("da-DK", { minimumFractionDigits: 2 });

// The shop's sections, made from Bandcamp's product types, in this order. Whatever type is
// not named goes under the last, catch-all section.
const categories = [
  { name: "T-Shirts", types: ["T-Shirt/Shirt"] },
  { name: "Vinyl", types: ["Vinyl LP"] },
  { name: "Caps", types: ["Hat"] },
  { name: "Other", types: [] },
];

// The category a product goes under by its Bandcamp type.
const categoryOf = (product: Product) =>
  (
    categories.find((c) => c.types.includes(product.type)) ??
    categories[categories.length - 1]
  ).name;

// Each section with the products in stock, in Bandcamp's order, and then everything that has
// sold out in a section of its own at the end, in the same category order. Empty sections are
// left out.
export const productsByCategory = () => {
  const inCategoryOrder = categories.flatMap(({ name }) =>
    products.filter((p) => categoryOf(p) === name),
  );
  return [
    ...categories.map(({ name }) => ({
      name,
      soldOut: false,
      products: inCategoryOrder.filter(
        (p) => categoryOf(p) === name && !isSoldOut(p),
      ),
    })),
    {
      name: "Sold out",
      soldOut: true,
      products: inCategoryOrder.filter(isSoldOut),
    },
  ].filter((category) => category.products.length > 0);
};
