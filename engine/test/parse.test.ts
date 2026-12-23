import * as fc from 'fast-check';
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
    ['• 402 - 178', '224'],
    ['____ 3. Which is larger, 0.3 or 0.25?', '0.3'],
    ['Which is larger, 0.7 or 0.65? Explain your answer.', '0.7'],
    ['Of 0.3 and 0.25, which is smaller?', '0.25'],
    ['Which of these three numbers is the greatest: A) 0.5 B) 0.45 C) 0.405', '0.5'],
    ['A rectangle is 5 cm long and 3 cm wide. What is its area?', '15'],
    ['What is the perimeter of a square with sides of 6 cm?', '24'],
    ['The scores: 3, 5, 10. What is the average?', '6'],
    ['Calculate 30% of 90.', '27'],
    ['25% off $40. What is the sale price?', '30'],
    ['Find 2/3 of 12.', '8'],
    ['Convert 3/8 to a decimal', '0.375'],
    ['Write 12/18 in simplest form.', '2/3'],
    ['Reduce 12/18 to lowest terms', '2/3'],
    ['3/4 + 1/8. Write your answer in simplest form.', '7/8'],
    ['Fill in the blank: 8 + 4 = __ + 5', '7'],
    ['What number goes in the box? 8 + 4 = __ + 5', '7'],
    ['Solve the equation 5n = 35', '7'],
    ['Find the value of x in 2x + 3 = 11', '4'],
    ['Find x: 2x + 3 = 11', '4'],
    ['Find .3 + .4', '0.7'],
    ['What is the sum of 3/4 and 1/2?', '5/4'],
    ['Subtract 28 from 45', '17'],
    ['What is the difference between 28 and 45?', '17'],
    ['What is the product of 0.4 and 0.3?', '0.12'],
    ['Divide 45 by 5', '9'],
    ['What is 5 squared?', '25'],
    ['3 x -4', '-12'],
    ['What is -93 divided by -3?', '31'],
    ['Solve 3x + 4 = 10 for x.', '2'],
    ['Which is the smallest value? (a) 3.4 (b) 1 (c) 2/9 (d) 2/7', '2/9'],
    ['Add: 3/4 + 1/2', '5/4'],
    ['Find each sum. .3 + .4', '0.7'],
    ['Evaluate the expression: 2 + 3 × 4', '14'],
    ['Solve each equation: 5n = 35', '7'],
    ['Write as a decimal: 3/8', '0.375'],
    ['1⁄2 + 1⁄3', '5/6'],
  ])('%s gives %s', (line, expected) => {
    expect(answer(line)).toBe(expected);
  });

  // Every one of these has a word or a shape in it that looks like something the
  // reader knows. Reading it as that would grade a question nobody asked.
  it.each([
    'Find the greatest common factor of 12 and 18',
    'What is the least common multiple of 4 and 6?',
    'Order from smallest to largest: 0.5, 0.45, 0.405',
    'Which is the second largest: 0.5, 0.45, 0.405?',
    'Which is not the largest: 0.5, 0.45, 0.405?',
    'How much larger is 45 than 28?',
    'Find a number greater than 3.4 and less than 3.5',
    'What is the largest number you can make with 3, 5 and 7?',
    'Which fraction is less than 1/2: 2/3, 3/8, 5/6?',
    'Which is greater, 3 + 4 or 2 × 5?',
    'Which is larger, 1/2 of 30 or 1/3 of 60?',
    'Which is larger: √9 or 2?',
    'Is 3/4 greater than 2/3?',
    'A rectangle has an area of 24 and a width of 4. What is its length?',
    'Find the length of a rectangle with area 24 and width 4',
    'Perimeter: 20, length: 6. Width?',
    'What is the area of a triangle with base 4 and height 6?',
    'What is the area of a 3 by 4 rectangle with a 1 by 2 hole?',
    'Find the area and perimeter of a 3 by 4 rectangle',
    'Find the mean and median of 3, 5, 10',
    'The mean of 4, 6 and x is 7. Find x.',
    'The average of 3 numbers is 5. What is their total?',
    'What is 20% of 50 + 10?',
    'What is 20% of 3 million?',
    'What is 10% of 20% of 300?',
    '20% of what number is 10?',
    'Increase 50 by 20% twice',
    'What is 1/4 of 2 dozen?',
    'What is 2/3 of 3/4?',
    'Convert 1 3/5 to a decimal',
    'Is 6/8 in simplest form?',
    'Write 3/8 as a decimal rounded to two places',
    '34.5 × 2.1. Show your work and round to the nearest ten.',
    '3/4 = □/12 = 15/□',
    'Expand 3(6x-4)',
    '6x-4',
    '2n + 3 65',
    'Which is larger: 1 000 or 999?',
    'Which is largest: 12345678901234567890, 5 or 7?',
    'Find the mean of 3, 1/0 and 5',
    'If x = 3, what is 2x + 4?',
    '5 + 3 = __ + 2 = __',
    '3 + 4 = 7. True or false?',
    '12/22/2026',
    '0⁰',
  ])('leaves out “%s”', (line) => {
    expect(parseLine(line).problem).toBeNull();
    expect(parseLine(line).why).toBeTruthy();
  });

  it('never skips over a word it doesn’t know', () => {
    const lines = ['Which is larger: 3/8 or 3/5?', 'What is the area of a 3 by 6 rectangle?', 'Find the mean of 3, 5 and 10', 'What is 3/5 as a decimal?',
      'Write 6/8 in simplest form', 'What is 20% of 50?', 'Increase 80 by 25%', 'What is 3/4 of 20?', 'What is the sum of 3 and 5?', 'What is 3/4 + 1/2?', 'Solve 2x + 6 = 20'];
    const words = ['not', 'half', 'twice', 'second', 'than', 'common', 'every', 'except', 'million', 'dozen', 'tenths', 'cubes', 'minus', 'about', 'x', '7', '+', '√', '%'];
    for (const line of lines) {
      expect(parseLine(line).problem, line).not.toBeNull();
      const parts = line.split(' ');
      for (const word of words) for (let i = 1; i <= parts.length; i++) {
        const said = [...parts.slice(0, i), word, ...parts.slice(i)].join(' ');
        const p = parseLine(said).problem;
        if (p) expect(prompt(p), said).not.toBe(prompt(parse(line)));
      }
    }
  });

  it('says why a line was skipped instead of guessing', () => {
    expect(parseLine('Explain why the sky is blue').why).toMatch(/No numbers/);
    expect(parseLine('What is the area of the triangle shown, 3 by 4?').problem).toBeNull();
    expect(parseLine('5 ÷ 0').why).toMatch(/no exact answer/);
    expect(parseLine('Which is larger: 1/2 or 2/4?').why).toMatch(/equal/);
    expect(parseLine('Order from least to greatest: 0.5, 0.45, 0.405').why).toMatch(/order/);
    expect(parseLine('Compare 0.4 and 0.35').why).toMatch(/Which is larger/);
    expect(parseLine('3/4 + 1/2 = 5/4').why).toMatch(/Already has an answer/);
    expect(parseLine('Sam has 12 apples and eats 5. How many are left?').why).toMatch(/Word problem/);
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

  const read = (text: string): (string | null)[] => parseQuiz(text).map((l) => l.problem && prompt(l.problem));

  it('takes labels, points and columns off a pasted worksheet', () => {
    expect(read('1. (2 points) What is 3/4 + 1/2?\n2) 402 - 178 = ____ (1 pt)\n#3 20% of 50 [2 pts]\nProblem 4: 2²')).toEqual(['3/4 + 1/2', '402 - 178', '20% of 50', '2²']);
    expect(read('1) 3 + 4 = ___\t2) 5 + 6 = ___\n3. 12 x 4 =      4. 48 ÷ 6 =')).toEqual(['3 + 4', '5 + 6', '12 × 4', '48 ÷ 6']);
  });

  it('keeps answer choices with their question', () => {
    expect(read('1. What is 3/4 + 1/2?\nA) 5/4\nB) 4/6\nC) 1\n2. 2²')).toEqual(['3/4 + 1/2', '2²']);
    expect(read('Which decimal is greatest?\na. 0.5\nb. 0.45\nc. 0.405')).toEqual(['Which is largest: 0.5, 0.45, 0.405?']);
    expect(read('What is 20% of 50? A) 10 B) 2.5 C) 30')).toEqual(['20% of 50']);
    expect(read('Which is greater, 3/4 or 2/3? (A) 3/4 (B) 2/3')).toEqual(['Which is largest: 3/4, 2/3?']);
  });

  it('survives anything anyone pastes, and always says something', () => {
    const bits = ['3', '-7', '0.45', '1/3', '2 1/2', '0', '1/0', '123456789012345678901', '0.12345678901234567', '7/98765432109876543210', '+', '-', '×', 'x', '÷', '/', '^', '²', '=', '(', ')', '%', '$', '_', '□', '?', '.', ',', ':', '<', '\\frac{1}{2}',
      'which', 'is', 'largest', 'smaller', 'the', 'mean', 'area', 'rectangle', 'of', 'and', 'by', 'as', 'a', 'decimal', 'simplify', 'increase', 'off', 'solve', 'add', 'subtract', 'from', 'difference', 'between', 'a)', 'b)', 'explain', 'cows', '\t', '   ', '\n', '½'];
    fc.assert(fc.property(fc.array(fc.constantFrom(...bits), { maxLength: 14 }), fc.constantFrom(' ', ''), (words, gap) => {
      for (const l of parseQuiz(words.join(gap))) expect(l.problem ? prompt(l.problem) : l.why).toBeTruthy();
    }), { numRuns: 5000 });
  });

  it('never drops a line without saying so', () => {
    const text = 'Divide.\na) 48/6\nb) 56/7\nc) 48 ÷ 6';
    expect(parseQuiz(text)).toHaveLength(4);
    expect(parseQuiz(text)[1]!.why).toMatch(/Just a number/);
  });
});
