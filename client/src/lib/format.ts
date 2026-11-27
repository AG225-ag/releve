const dateOptions: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" };
export const todayLabel = new Intl.DateTimeFormat("fr-FR", dateOptions).format(new Date());
export const shortDateTime = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
