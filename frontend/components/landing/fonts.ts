import { Anton, Instrument_Serif } from 'next/font/google';

/** Landing-only display faces. Anton replaces --font-display inside the page wrapper. */
const anton = Anton({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-display' });
const instrument = Instrument_Serif({ weight: '400', style: 'italic', subsets: ['latin'], display: 'swap', variable: '--font-quote' });

export const landingFonts = `${anton.variable} ${instrument.variable}`;
