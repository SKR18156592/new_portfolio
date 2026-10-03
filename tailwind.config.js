/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html'],
    darkMode: 'class',
    theme: {
        extend: {
            fontFamily: {
                display: ['"Bricolage Grotesque"', 'sans-serif'],
                body: ['"Instrument Sans"', 'sans-serif'],
                mono: ['"Space Mono"', 'monospace'],
            },
            // Colours come from CSS variables (src/tailwind.css) so dark mode can swap them.
            colors: {
                banana: {
                    50: 'rgb(var(--c-banana-50) / <alpha-value>)',
                    100: 'rgb(var(--c-banana-100) / <alpha-value>)',
                    200: 'rgb(var(--c-banana-200) / <alpha-value>)',
                    300: 'rgb(var(--c-banana-300) / <alpha-value>)',
                    400: 'rgb(var(--c-banana-400) / <alpha-value>)',
                    500: 'rgb(var(--c-banana-500) / <alpha-value>)',
                },
                vine: {
                    100: 'rgb(var(--c-vine-100) / <alpha-value>)',
                    200: 'rgb(var(--c-vine-200) / <alpha-value>)',
                    600: 'rgb(var(--c-vine-600) / <alpha-value>)',
                },
                studio: {
                    ink: 'rgb(var(--c-ink) / <alpha-value>)',        // text, borders
                    tile: 'rgb(var(--c-tile) / <alpha-value>)',      // dark icon tiles and pills
                    paper: 'rgb(var(--c-paper) / <alpha-value>)',    // page background
                    field: 'rgb(var(--c-field) / <alpha-value>)',    // form inputs
                    ripe: 'rgb(var(--c-ripe) / <alpha-value>)',
                    peach: 'rgb(var(--c-peach) / <alpha-value>)',
                }
            },
            animation: {
                'spin-slow': 'spin 12s linear infinite',
                'scale-in': 'scaleIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                'float': 'float 4s ease-in-out infinite',
            },
            keyframes: {
                scaleIn: {
                    '0%': { opacity: '0', transform: 'scale(0.96)' },
                    '100%': { opacity: '1', transform: 'scale(1)' },
                },
                float: {
                    '0%, 100%': { transform: 'translateY(0px)' },
                    '50%': { transform: 'translateY(-6px)' },
                }
            }
        }
    }
};
