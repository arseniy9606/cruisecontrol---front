export const mockOnly = import.meta.env.MODE === "pages";
export const publicFile = (path: string) => import.meta.env.BASE_URL + path;
