// iOS always draws Apple's own glass.
export const isSolidGlass = () => false;
export const useSolidGlass = () => false;
export const forceSolidGlass = (_next: boolean) => {};
// iOS strengthens its own colours under Increase Contrast.
export const useHighTextContrast = () => false;
