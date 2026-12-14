export const site = {
  name: "CartPing",
  by: "Talha Labs",
  byUrl: "https://talha-labs.pages.dev",
  productUrl: "https://talha-labs.pages.dev/products/cartping",
  url: "https://cartping.pages.dev",
  email: "talhabinsalehasif32@gmail.com",
  whatsapp: "8801700547094",
  price: "$5 / month",
};
export const waMe = (text: string) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
