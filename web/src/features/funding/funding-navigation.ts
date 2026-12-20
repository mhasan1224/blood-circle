export const redirectToStripeCheckout = (checkoutUrl: string) => {
  window.location.assign(checkoutUrl);
};
