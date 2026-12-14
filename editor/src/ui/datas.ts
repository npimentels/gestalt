export const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export const MESES_CURTOS = MESES.map((m) => m.slice(0, 3));

/** "14 de dezembro" a partir de "12-14". */
export const dataLonga = (mmdd: string) =>
  mmdd ? `${Number(mmdd.slice(3))} de ${MESES[Number(mmdd.slice(0, 2)) - 1]}` : 'Dia não definido';
