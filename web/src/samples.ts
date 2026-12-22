/** Papers to try on "Read a student". Benny's are real. The others are made up, and say so. */
export interface Sample {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly rows: readonly (readonly [string, string])[];
  /** Start with our list of known ideas switched off, to show the search at work. */
  readonly bare?: boolean;
}

export const SAMPLES: readonly Sample[] = [
  {
    id: 'benny',
    name: 'Benny, 1973',
    about: 'Every fraction Benny turned into a decimal for the researcher who interviewed him. He was twelve.',
    bare: true,
    rows: [
      ['2/10 as a decimal', '1.2'], ['5/10 as a decimal', '1.5'], ['400/400 as a decimal', '8.00'], ['9/10 as a decimal', '1.9'],
      ['429/100 as a decimal', '5.29'], ['3/1000 as a decimal', '1.003'], ['27/15 as a decimal', '4.2'], ['1/8 as a decimal', '.9'],
      ['1/9 as a decimal', '1.0'], ['4/6 as a decimal', '1.0'], ['4/11 as a decimal', '1.5'], ['11/4 as a decimal', '1.5'],
    ],
  },
  {
    id: 'benny-decimals',
    name: 'Benny again',
    about: 'His other rule, for calculating with decimals. Two of these answers are right.',
    bare: true,
    rows: [['.3 + .4', '.07'], ['.44 + .44', '.0088'], ['4 + 1.6', '2.0'], ['7.48 - 7', '7.41'], ['2 + .8', '1.0'], ['2 + .3', '.5'], ['.7 × .5', '.35'], ['8 × .4', '3.2']],
  },
  {
    id: 'subtract',
    name: 'Which idea is it?',
    about: 'A made-up student. Two different ideas would give these same answers, and one more question tells them apart.',
    rows: [['50 - 27', '37'], ['80 - 46', '46'], ['68 - 41', '27']],
  },
  {
    id: 'new',
    name: 'A rule nobody listed',
    about: 'A made-up student with an idea that isn’t among our 74.',
    rows: [['20% of 60', '26'], ['30% of 50', '35'], ['25% of 100', '35']],
  },
  {
    id: 'slip',
    name: 'Just a slip',
    about: 'A made-up student who knows what they’re doing and got one wrong.',
    rows: [['43 + 25', '69'], ['58 - 27', '31'], ['12 × 14', '168'], ['20% of 50', '10']],
  },
];
