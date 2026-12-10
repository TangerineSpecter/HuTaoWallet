import { readonly, ref } from "vue";

const MOBILE_QUERY = "(max-width: 860px)";

const supportsMatchMedia =
  typeof window !== "undefined" && typeof window.matchMedia === "function";

const isMobile = ref(supportsMatchMedia ? window.matchMedia(MOBILE_QUERY).matches : false);

if (supportsMatchMedia) {
  const mediaQuery = window.matchMedia(MOBILE_QUERY);
  const handleChange = (event: MediaQueryListEvent) => {
    isMobile.value = event.matches;
  };
  if (typeof mediaQuery.addEventListener === "function") {
    mediaQuery.addEventListener("change", handleChange);
  } else {
    mediaQuery.addListener(handleChange);
  }
}

export { isMobile };

export function useIsMobile() {
  return { isMobile: readonly(isMobile) };
}
