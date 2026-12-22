import { describe, expect, it } from 'vitest';
import { parse, parseLine, parseQuiz } from '../src/parse.ts';
import { prompt, solve } from '../src/problem.ts';

const answer = (s: string): string => solve(parse(s)).text;

describe('reading worksheet lines', () => {
  it.each([
    ['1. 52 - 27 =', '25'],
    ['Q2) 47 + 38 = ___', '85'],
    ['7,064 + 1,000 =', '8064'],
    ['23 x 14', '322'],
    ['612 ÷ 6', '102'],
    ['0.5 + 0.7', '1.2'],
    ['.3 + .4', '0.7'],
    ['.2 x .3 x .4', '0.024'],
    ['1/3 + 2/5 =', '11/15'],
    ['½ + ¼', '3/4'],
    ['1 1/2 + 3/4', '2 1/4'],
    ['1½ × 28', '42'],
    ['\\( \\frac{1}{2} \\div 6 \\)', '1/12'],
    ['What is 2/3 × 5?', '10/3'],
    ['(-8) - (-5) = ?', '-3'],
    ['−3 + −5', '-8'],
    ['2 + 3 × 4', '14'],
    ['(2 + 3) × 4', '20'],
    ['60 - 42 ÷ 6 =', '53'],
    ['2 × 3²', '18'],
    ['2²', '4'],
    ['5^3', '125'],
    ['20% of 60', '12'],
    ['15% × 440', '66'],
    ['20% off £50', '40'],
    ['Increase 80 by 25%', '100'],
    ['3/5 of 120', '72'],
    ['8 + 4 = □ + 5', '7'],
    ['8 + 4 = 5 + ?', '7'],
    ['□/10 = 9/15', '6'],
    ['A/10 = 9/15', '6'],
    ['x + 3 = 10', '7'],
    ['2y = 24', '12'],
    ['Solve 2x + 6 = 20', '7'],
    ['x/4 = 3', '12'],
    ['□ - 100 = 1,059', '1159'],
    ['5 × □ = 35', '7'],
    ['Area of a 3 by 6 rectangle', '18'],
    ['What is the perimeter of a rectangle 5 cm by 3 cm?', '16'],
    ['Find the area of a square with side 4 cm', '16'],
    ['Find the mean of 2, 4, 6', '4'],
    ['What is the median of 7, 1, 4?', '4'],
    ['Write 2/10 as a decimal', '0.2'],
    ['Simplify 16/64', '1/4'],
    ['Expand (x + 3)²', 'x² + 6x + 9'],
    ['Expand 2(x + 5)', '2x + 10'],
    ['Simplify 3x + 4 + 2x', '5x + 4'],
    ['Which is larger: 0.45 or 0.6?', '0.6'],
    ['Which number is the greatest? 6, 6.0001, 6.079, 6.2', '6.2'],
    ['Circle the smaller fraction: 3/4, 5/8', '5/8'],
    ['Which is larger, 1/4 or 1/3?', '1/3'],
  ])('%s gives %s', (line, expected) => {
    expect(answer(line)).toBe(expected);
  });

  it('says why a line was skipped instead of guessing', () => {
    expect(parseLine('Explain why the sky is blue').why).toMatch(/No numbers/);
    expect(parseLine('What is the area of the triangle shown, 3 by 4?').problem).toBeNull();
    expect(parseLine('5 ÷ 0').why).toMatch(/no exact answer/);
    expect(parseLine('Which is larger: 1/2 or 2/4?').problem).toBeNull();
  });

  it('prints a canonical line that reads back as the same problem', () => {
    const lines = ['52 - 27', '2 + 3 × 4', '(2 + 3) × 4', '2 × 3²', '-3 + (-5)', '20% off 50', '8 + 4 = □ + 5', 'x + 3 = 10', '5 × □ = 35',
      '2x - 6 = 20', 'Expand (x - 3)²', 'Expand 2(x + 5)', '3x + 4', '3x + 4 + 2x', '3x + 2x', '□/10 = 9/15', 'Median of 7, 1, 4', 'Which is smallest: 0.3, 0.25'];
    for (const l of lines) {
      const p = parse(l);
      expect(parse(prompt(p)), l).toEqual(p);
    }
  });

  it('keeps blank lines out of a quiz', () => {
    expect(parseQuiz('2²\n\n3²\n')).toHaveLength(2);
  });
});
