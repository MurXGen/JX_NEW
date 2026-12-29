/* +$180 / -$95 */
export const money = (n) => `${n < 0 ? "-" : "+"}$${Math.abs(n).toLocaleString("en-US")}`;
