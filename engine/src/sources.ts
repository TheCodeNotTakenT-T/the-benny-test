/**
 * Where each misconception comes from, and how far we checked the source.
 *
 *   read      we read the passage that describes the error
 *   abstract  we read the abstract or summary only
 *   via       we read about it in another source, named in `via`
 *
 * A rule with no source here does not go in the library. Several were cut or
 * corrected for that reason; see research/LIBRARY.md.
 */
export type Checked = 'read' | 'abstract' | 'via';

export interface Source {
  readonly cite: string;
  readonly url: string;
  readonly kind: 'study' | 'dataset' | 'teaching';
  readonly checked: Checked;
  readonly via?: string;
}

const merga = 'https://merga.net.au/wp-content/uploads/DOCS/common/Uploaded%20files/Annual%20Conference%20Proceedings/';
const barton = (page: string, topic: string): Source => ({
  cite: `Barton, C. Probing Questions: ${topic}. Mr Barton Maths.`,
  url: `https://mrbartonmaths.com/${page}-probing-questions/`,
  kind: 'teaching',
  checked: 'read',
});

export const SOURCES = {
  erlwanger: {
    cite: 'Erlwanger, S. H. (1973). Benny’s conception of rules and answers in IPI mathematics. Journal of Children’s Mathematical Behavior, 1(2), 7–26.',
    url: 'https://gwern.net/doc/math/1973-erlwanger.pdf',
    kind: 'study',
    checked: 'read',
  },
  'brown-burton': {
    cite: 'Brown, J. S., & Burton, R. R. (1978). Diagnostic models for procedural bugs in basic mathematical skills. Cognitive Science, 2(2), 155–192.',
    url: 'https://doi.org/10.1207/s15516709cog0202_4',
    kind: 'study',
    checked: 'abstract',
  },
  'brown-vanlehn': {
    cite: 'Brown, J. S., & VanLehn, K. (1980). Repair theory: A generative theory of bugs in procedural skills. Cognitive Science, 4(4), 379–426.',
    url: 'https://doi.org/10.1207/s15516709cog0404_3',
    kind: 'study',
    checked: 'abstract',
  },
  malrulelib: {
    cite: 'Chen, X., Liu, N., & Sonkar, S. (2026). MalruleLib: Large-scale executable misconception reasoning with step traces for modeling student thinking in mathematics. arXiv:2601.03217.',
    url: 'https://arxiv.org/abs/2601.03217',
    kind: 'study',
    checked: 'read',
  },
  siegler: {
    cite: 'Siegler, R. S., Im, S., Schiller, L. K., Tian, J., & Braithwaite, D. W. (2020). The sleep of reason produces monsters: How and when biased input shapes mathematics learning. Annual Review of Developmental Psychology, 2, 413–435.',
    url: 'https://doi.org/10.1146/annurev-devpsych-041620-031544',
    kind: 'study',
    checked: 'read',
  },
  'hiebert-wearne': {
    cite: 'Hiebert, J., & Wearne, D. (1985). A model of students’ decimal computation procedures. Cognition and Instruction, 2(3–4), 175–205.',
    url: 'https://doi.org/10.1080/07370008.1985.9648916',
    kind: 'study',
    checked: 'via',
    via: 'siegler',
  },
  clarke: {
    cite: 'Clarke, D. M., Roche, A., & Mitchell, A. (2007). Year six fraction understanding: A part of the whole story. MERGA 30, 207–216.',
    url: `${merga}2007%20Annual%20Conference%20Proceedings/RP152007%20Clarke%20Roche%20Mitchell.pdf`,
    kind: 'study',
    checked: 'read',
  },
  nimitpun: {
    cite: 'Nimitpun, A. (2016). A study of mathematical misconception about the algorithm of long division among Prathomsuksa 4th students of La-orutis Demonstration School. SDU Research Journal, 12(2).',
    url: 'https://so03.tci-thaijo.org/index.php/sduhs/article/download/186385/130975/542794',
    kind: 'study',
    checked: 'abstract',
  },
  'uni-ctlm': {
    cite: 'Center for Teaching and Learning Mathematics, University of Northern Iowa (2010). Subtracting fractions: Check your understanding.',
    url: 'https://ctlm.uni.edu/sites/default/files/inline-files/check_your_understandingsubtracting_fractions_1.pdf',
    kind: 'teaching',
    checked: 'read',
  },
  bridges: {
    cite: 'Bridging Practices Among Connecticut Mathematics Educators, University of Connecticut (2015). Critique task: multiplying mixed numbers, grade 5.',
    url: 'https://bridges.education.uconn.edu/2015/06/19/gr-5_nf_fractionsmultiplication_problem_critique_5-32',
    kind: 'teaching',
    checked: 'read',
  },
  'steinle-stacey': {
    cite: 'Steinle, V., & Stacey, K. (2004). A longitudinal study of students’ understanding of decimal notation: An overview and refined results. MERGA 27.',
    url: `${merga}2004%20Annual%20Conference%20Proceedings/RP652004%20Steinle%20Stacey.pdf`,
    kind: 'study',
    checked: 'read',
  },
  mcintosh: {
    cite: 'McIntosh, A. (2002). Common errors in mental computation of students in grades 3–10. MERGA 25.',
    url: `${merga}2002%20Annual%20Conference%20Proceedings/RP_McIntosh_2002.pdf`,
    kind: 'study',
    checked: 'read',
  },
  'lai-murray': {
    cite: 'Lai, M. Y., & Murray, S. (2014). What do error patterns tell us about Hong Kong Chinese and Australian students’ understanding of decimal numbers?',
    url: 'https://opus.lib.uts.edu.au/bitstream/10453/131218/1/What%20do%20error%20patterns%20tell%20us%20about.pdf',
    kind: 'study',
    checked: 'read',
  },
  'rittle-johnson': {
    cite: 'Rittle-Johnson, B., Adler, R., Durkin, K., Burleigh, L., King, J., & Crossley, S. (2025). Detecting math misconceptions: An AI benchmark dataset. AIME-Con 2025, works in progress, 20–24.',
    url: 'https://aclanthology.org/2025.aimecon-wip.3/',
    kind: 'dataset',
    checked: 'read',
  },
  otero: {
    cite: 'Otero, N., Druga, S., & Lan, A. (2024). A benchmark for math misconceptions: Bridging gaps in middle school algebra with AI-supported instruction. arXiv:2412.03765.',
    url: 'https://arxiv.org/abs/2412.03765',
    kind: 'dataset',
    checked: 'read',
  },
  bye: {
    cite: 'Bye, J. K., Chan, J. Y.-C., Closser, A. H., Lee, J.-E., Shaw, S. T., & Ottmar, E. R. (2024). Perceiving precedence: Order of operations errors are predicted by perception of equivalent expressions. Journal of Numerical Cognition, 10, e14103.',
    url: 'https://doi.org/10.5964/jnc.14103',
    kind: 'study',
    checked: 'read',
  },
  tabak: {
    cite: 'Tabak, S. (2019). 6th, 7th and 8th grade students’ misconceptions about the order of operations. International Journal of Educational Methodology, 5(3), 363–373.',
    url: 'https://doi.org/10.12973/ijem.5.3.363',
    kind: 'study',
    checked: 'read',
  },
  ulusoy: {
    cite: 'Ulusoy, F. (2019). Serious obstacles hindering middle school students’ understanding of integer exponents. International Journal of Research in Education and Science, 5(1), 52–69.',
    url: 'https://ijres.net/index.php/ijres/article/view/328/pdf',
    kind: 'study',
    checked: 'read',
  },
  baratta: {
    cite: 'Baratta, W., Price, B., Stacey, K., Steinle, V., & Gvozdenko, E. (2010). Percentages: The effect of problem structure, number complexity and calculation format. MERGA 33.',
    url: `${merga}2010%20Annual%20Conference%20Proceedings/MERGA33_BarattaEtAl.pdf`,
    kind: 'study',
    checked: 'read',
  },
  booth: {
    cite: 'Booth, J. L., Barbieri, C., Eyer, F., & Paré-Blagoev, E. J. (2014). Persistent and pernicious errors in algebraic problem solving. Journal of Problem Solving, 7(1).',
    url: 'https://files.eric.ed.gov/fulltext/EJ1059995.pdf',
    kind: 'study',
    checked: 'read',
  },
  elkjaer: {
    cite: 'Elkjær, M., & Hodgen, J. (2022). Replicating a study with tasks associated with the equals sign in an online environment. PME 45, vol. 2.',
    url: 'https://discovery.ucl.ac.uk/10188686/1/proceedings-pme-45-vol2-32.pdf',
    kind: 'study',
    checked: 'read',
  },
  falkner: {
    cite: 'Falkner, K. P., Levi, L., & Carpenter, T. P. (1999). Children’s understanding of equality: A foundation for algebra. Teaching Children Mathematics, 6(4), 232–236.',
    url: 'https://doi.org/10.5951/tcm.6.4.0232',
    kind: 'study',
    checked: 'via',
    via: 'elkjaer',
  },
  whitacre: {
    cite: 'Whitacre, I., Azuz, B., Lamb, L. L. C., Bishop, J. P., Schappelle, B. P., & Philipp, R. A. (2017). Integer comparisons across the grades: Students’ justifications and ways of reasoning. Journal of Mathematical Behavior, 45, 47–62.',
    url: 'https://doi.org/10.1016/j.jmathb.2016.11.001',
    kind: 'study',
    checked: 'read',
  },
  bishop: {
    cite: 'Bishop, J. P., Lamb, L. L., Philipp, R. A., Whitacre, I., Schappelle, B. P., & Lewis, M. L. (2014). Obstacles and affordances for integer reasoning: An analysis of children’s thinking and the history of mathematics. Journal for Research in Mathematics Education, 45(1), 19–61.',
    url: 'https://doi.org/10.5951/jresematheduc.45.1.0019',
    kind: 'study',
    checked: 'read',
  },
  makonye: {
    cite: 'Makonye, J. P., & Fakude, J. (2016). A study of errors and misconceptions in the learning of addition and subtraction of directed numbers in grade 8. SAGE Open.',
    url: 'https://doi.org/10.1177/2158244016671375',
    kind: 'study',
    checked: 'abstract',
  },
  'tan-sisman': {
    cite: 'Tan Şişman, G., & Aksu, M. (2016). A study on sixth grade students’ misconceptions and errors in spatial measurement: Length, area, and volume. International Journal of Science and Mathematics Education, 14(7), 1293–1319.',
    url: 'https://doi.org/10.1007/s10763-015-9642-5',
    kind: 'study',
    checked: 'abstract',
  },
  gill: {
    cite: 'Gill, S., Kosko, K. W., & Egbedeyi, T. (2025). Fifth grade students’ multiplicative reasoning when engaging with partial products. Proceedings of the 52nd Annual Meeting of the Research Council on Mathematics Learning, 9–16.',
    url: 'https://par.nsf.gov/servlets/purl/10599931',
    kind: 'study',
    checked: 'read',
  },
  girit: {
    cite: 'Girit, D., & Akyuz, D. (2016). Pre-service middle school mathematics teachers’ understanding of students’ knowledge: Location of decimal numbers on a number line. International Journal of Education in Mathematics, Science and Technology, 4(2), 84–100.',
    url: 'https://files.eric.ed.gov/fulltext/EJ1099630.pdf',
    kind: 'study',
    checked: 'read',
  },
  ross: {
    cite: 'Ross, A., & Andreas, J. (2025). Learning to make MISTAKEs: Modeling incorrect student thinking and key errors. arXiv:2510.11502.',
    url: 'https://arxiv.org/abs/2510.11502',
    kind: 'study',
    checked: 'read',
  },
  'b-add': barton('mental-addition-and-subtraction', 'Mental addition and subtraction'),
  'b-frac-order': barton('ordering-fractions', 'Ordering fractions'),
  'b-frac-add': barton('adding-and-subtracting-fractions', 'Adding and subtracting fractions'),
  'b-frac-mul': barton('multiplying-fractions', 'Multiplying fractions'),
  'b-frac-div': barton('dividing-fractions', 'Dividing fractions'),
  'b-frac-of': barton('fractions-of-an-amount', 'Fractions of an amount'),
  'b-frac-same': barton('simplifying-and-equivalent-fractions', 'Simplifying and equivalent fractions'),
  'b-frac-dec': barton('converting-between-decimals-and-fractions', 'Converting between decimals and fractions'),
  'b-dec-mul': barton('multiplying-and-dividing-with-decimals', 'Multiplying and dividing with decimals'),
  'b-neg-order': barton('ordering-negative-numbers', 'Ordering negative numbers'),
  'b-order': barton('order-of-operations', 'Order of operations'),
  'b-powers': barton('powers', 'Powers'),
  'b-percent': barton('percentage-of-an-amount', 'Percentage of an amount'),
  'b-percent-change': barton('percentage-increase-and-decrease', 'Percentage increase and decrease'),
  'b-solve': barton('solving-linear-equations', 'Solving linear equations'),
  'b-expand': barton('expanding-single-brackets', 'Expanding single brackets'),
  'b-expand-double': barton('expanding-double-brackets', 'Expanding double brackets'),
  'b-collect': barton('simplifying-expressions-by-collecting-like-terms', 'Collecting like terms'),
  'b-perimeter': barton('perimeter', 'Perimeter'),
  'b-stats': barton('mean-median-mode-and-range-from-a-list-of-data', 'Mean, median, mode and range'),
  'b-range': barton('range-for-a-list-of-data', 'Range from a list of data'),
  elmer: {
    cite: 'Illustrative Mathematics. Elmer’s multiplication error (5.NBT.B.5).',
    url: 'https://www.illustrativemathematics.org/content-standards/5/NBT/B/5/tasks/1812',
    kind: 'teaching',
    checked: 'read',
  },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;
