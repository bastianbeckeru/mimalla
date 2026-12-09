import type { SeedInstitution } from "@/server/db/seed";

const FIC = { name: "Facultad de Ingeniería y Ciencias", acronym: "FIC" };

export const SEED_INSTITUTIONS: SeedInstitution[] = [
  {
    slug: "uch",
    acronym: "UCH",
    name: "Universidad de Chile",
    country: "CL",
    programs: [
      {
        slug: "quimica-y-farmacia",
        name: "Química y Farmacia",
        metadata: {
          department: {
            name: "Facultad de Ciencias Químicas y Farmacéuticas",
            acronym: "FCQF",
          },
          siesCode: "I70S1C177J1V2",
          demreCode: 11037,
          schedule: "DAYTIME",
        },
      },
    ],
  },
  {
    slug: "udp",
    acronym: "UDP",
    name: "Universidad Diego Portales",
    country: "CL",
    programs: [
      {
        slug: "derecho",
        name: "Derecho",
        metadata: {
          department: { name: "Facultad de Derecho", acronym: "FD" },
          siesCode: "I3S1C1J1V1",
          demreCode: 38004,
          schedule: "DAYTIME",
        },
      },
      {
        slug: "ingenieria-civil-en-informatica-y-telecomunicaciones",
        name: "Ingeniería Civil en Informática y Telecomunicaciones",
        metadata: {
          department: FIC,
          siesCode: "I3S1C11J1V1",
          demreCode: 38175,
          schedule: "DAYTIME",
        },
      },
      {
        slug: "ingenieria-civil-en-obras-civiles",
        name: "Ingeniería Civil en Obras Civiles",
        metadata: {
          department: FIC,
          siesCode: "I3S1C49J1V1",
          demreCode: 38176,
          schedule: "DAYTIME",
        },
      },
      {
        slug: "ingenieria-civil-industrial",
        name: "Ingeniería Civil Industrial",
        metadata: {
          department: FIC,
          siesCode: "I3S1C10J1V1",
          demreCode: 38174,
          schedule: "DAYTIME",
        },
      },
      {
        slug: "ingenieria-civil-plan-comun",
        name: "Ingeniería Civil Plan Común",
        metadata: {
          department: FIC,
          siesCode: "I3S1C300J1V1",
          demreCode: 38080,
          schedule: "DAYTIME",
        },
      },
      {
        slug: "obstetricia-y-neonatologia",
        name: "Obstetricia y Neonatología",
        metadata: {
          department: {
            name: "Facultad de Salud y Odontología",
            acronym: "FSO",
          },
          siesCode: "I3S1C310J1V1",
          demreCode: 38323,
          schedule: "DAYTIME",
        },
      },
      {
        slug: "psicologia",
        name: "Psicología",
        metadata: {
          department: { name: "Facultad de Psicología", acronym: "FP" },
          siesCode: "I3S1C12J1V1",
          demreCode: 38005,
          schedule: "DAYTIME",
        },
      },
    ],
  },
];
