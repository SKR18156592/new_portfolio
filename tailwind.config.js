/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './script.js', './notes/*.html', './projects/*.html'],
    theme: {
        extend: {
            fontFamily: {
                display: ['"Bricolage Grotesque"', 'sans-serif'],
                body: ['"Instrument Sans"', 'sans-serif'],
                mono: ['"Space Mono"', 'monospace'],
            },
            colors: {
                banana: {
                    50: '#FFFDF5',
                    100: '#FFF9DC',
                    200: '#FFF6D6',
                    300: '#FFF176',
                    400: '#FDD835',
                    500: '#FBC02D',
                },
                vine: {
                    100: '#E2F0EC',
                    200: '#B8D8D0',
                    600: '#2C7466',
                },
                studio: {
                    ink: '#191A17',
                    ripe: '#E2542A',
                    peach: '#FFEDE1',
                    apricot: '#FBD5C1', // Apps & Tools project category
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
