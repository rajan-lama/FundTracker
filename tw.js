import { create } from 'twrnc';

const tailwindConfig = {
  theme: {
    extend: {
      colors: {
        "on-error": "#ffffff",
        "surface-dim": "#ccdbf4",
        "error-container": "#ffdad6",
        "surface-tint": "#006c49",
        "surface": "#f8f9ff",
        "on-background": "#0d1c2f",
        "inverse-surface": "#233144",
        "secondary": "#505f76",
        "secondary-fixed": "#d3e4fe",
        "on-surface": "#0d1c2f",
        "surface-variant": "#d5e3fd",
        "tertiary": "#99443a",
        "tertiary-fixed-dim": "#ffb4a9",
        "surface-container-highest": "#d5e3fd",
        "on-primary-container": "#004f34",
        "on-secondary": "#ffffff",
        "inverse-on-surface": "#ebf1ff",
        "secondary-container": "#d0e1fb",
        "tertiary-fixed": "#ffdad5",
        "background": "#f8f9ff",
        "on-surface-variant": "#3e4a3f",
        "error": "#ba1a1a",
        "on-tertiary-container": "#782b23",
        "tertiary-container": "#ff9587",
        "on-tertiary": "#ffffff",
        "on-primary-fixed": "#002113",
        "on-tertiary-fixed-variant": "#7b2e25",
        "surface-container-lowest": "#ffffff",
        "primary-container": "#31c98f",
        "surface-container": "#e6eeff",
        "outline-variant": "#bdcabc",
        "primary-fixed": "#6ffbbe",
        "secondary-fixed-dim": "#b7c8e1",
        "primary": "#006c49",
        "on-error-container": "#93000a",
        "on-primary": "#ffffff",
        "surface-container-high": "#dde9ff",
        "on-tertiary-fixed": "#3f0302",
        "surface-container-low": "#eff4ff",
        "primary-fixed-dim": "#4edea3",
        "on-primary-fixed-variant": "#005236",
        "on-secondary-container": "#54647a",
        "outline": "#6e7a6e",
        "inverse-primary": "#4edea3",
        "surface-bright": "#f8f9ff",
        "on-secondary-fixed-variant": "#38485d",
        "on-secondary-fixed": "#0b1c30"
      },
      fontFamily: {
        "headline": ["Manrope"],
        "body": ["Inter"],
        "label": ["Inter"]
      },
      borderRadius: { "DEFAULT": "0.25rem", "lg": "16px", "xl": "24px", "full": "9999px" },
    },
  },
};

const tw = create(tailwindConfig);

export default tw;
