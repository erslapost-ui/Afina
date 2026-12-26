/**
 * Descubrimientos que Fina trae de sus paseos. Cada uno resume una fuente concreta y se elige
 * según lo que hay en la rutina de la persona. Textos revisados contra la fuente; nada de promesas.
 */
import { BRAND } from './brand';
import { activesOf } from './scoring';
import type { AppState } from './store';

export interface Discovery { id: string; title: string; body: string; try?: string; source: { title: string; url: string }; families?: string[]; topic: 'sol' | 'activos' | 'mitos' | 'habitos' }

export const DISCOVERIES: Discovery[] = [
  {
    "id": "sol-cantidad",
    "topic": "sol",
    "families": [
      "uv_filter"
    ],
    "title": "Dos líneas en los dedos",
    "body": "La AEMPS orienta la cantidad de protector para la cara con dos líneas de producto a lo largo de los dedos y unos 30 ml para el cuerpo.",
    "try": "Mañana, mide las dos líneas antes de extenderlo.",
    "source": {
      "title": "AEMPS · campaña de protección solar",
      "url": "https://www.aemps.gob.es/?p=43401"
    }
  },
  {
    "id": "sol-reaplicar",
    "topic": "sol",
    "families": [
      "uv_filter"
    ],
    "title": "Cada dos horas al aire libre",
    "body": "La AEMPS recomienda reaplicar el protector cada dos horas y también después de sudar, bañarte o secarte con la toalla.",
    "try": "Si hoy sales, activa el modo sol y te aviso.",
    "source": {
      "title": "AEMPS · campaña de protección solar",
      "url": "https://www.aemps.gob.es/?p=43401"
    }
  },
  {
    "id": "sol-uv3",
    "topic": "sol",
    "title": "El número que importa: UV 3",
    "body": "La OMS recomienda protegerse cuando el índice UV es 3 o más. Ese valor puede darse aunque esté nublado o no haga calor.",
    "try": "Mira hoy el índice UV en el parte del tiempo.",
    "source": {
      "title": "OMS · Radiación ultravioleta",
      "url": "https://who.int/news-room/fact-sheets/detail/ultraviolet-radiation"
    }
  },
  {
    "id": "sol-sombra",
    "topic": "sol",
    "title": "Sombra y ropa, primero",
    "body": "Para la OMS, la sombra y la ropa protegen mejor que el protector, que se reserva para la piel que queda al descubierto. Y avisa: el protector no sirve para alargar el tiempo al sol.",
    "source": {
      "title": "OMS · Radiación ultravioleta",
      "url": "https://who.int/news-room/fact-sheets/detail/ultraviolet-radiation"
    }
  },
  {
    "id": "sol-encuesta",
    "topic": "sol",
    "families": [
      "uv_filter"
    ],
    "title": "Creemos que dura más de lo que reaplicamos",
    "body": "En una encuesta a 203 adultos en Alemania (2024), quienes reaplicaban lo hacían de media cada 4,5 horas, más del doble de lo recomendado.",
    "source": {
      "title": "Encuesta sobre hábitos de protector solar (Karger, 2024)",
      "url": "https://karger.com/article/doi/10.1159/000542782"
    }
  },
  {
    "id": "habito-recordatorio",
    "topic": "habitos",
    "title": "Un aviso a tiempo ayuda",
    "body": "En un ensayo con 70 adultos durante 6 semanas, quienes recibían un recordatorio diario se pusieron protector el 56 % de los días, frente al 30 % sin recordatorio.",
    "source": {
      "title": "JAMA Dermatology, 2009",
      "url": "https://jamanetwork.com/journals/jamadermatology/fullarticle/712278"
    }
  },
  {
    "id": "tretinoina-luz",
    "topic": "activos",
    "families": [
      "retinoid",
      "benzoyl_peroxide"
    ],
    "title": "Por qué el retinoide va de noche",
    "body": "En laboratorio, la luz junto al peróxido de benzoilo degradó más de la mitad de la tretinoína en unas 2 horas. El adapaleno se mantuvo estable en las mismas condiciones.",
    "source": {
      "title": "Br J Dermatol, 1998",
      "url": "https://pubmed.ncbi.nlm.nih.gov/9990414/"
    }
  },
  {
    "id": "mito-niacinamida-vitc",
    "topic": "mitos",
    "families": [
      "niacinamide",
      "vitamin_c_laa",
      "vitamin_c_derivative"
    ],
    "title": "El mito de 1944",
    "body": "La idea de que la niacinamida y la vitamina C se anulan viene de experimentos en agua de 1944. No hay datos de pérdida de actividad a las concentraciones de la cosmética.",
    "source": {
      "title": "Vegalab · niacinamida y vitamina C",
      "url": "https://www.vegalab.com/beauty-science/knowledge/myths/niacinamide-vitamin-c"
    }
  },
  {
    "id": "vitc-peroxido",
    "topic": "activos",
    "families": [
      "vitamin_c_laa",
      "benzoyl_peroxide"
    ],
    "title": "Vitamina C y peróxido, mejor separados",
    "body": "El peróxido de benzoilo es oxidante y la vitamina C pura se oxida con facilidad. Por eso se aconseja usarlos en momentos distintos del día.",
    "source": {
      "title": "British Skin Foundation",
      "url": "https://www.britishskinfoundation.org.uk/Blog/which-pharmaceutical-skincare-you-shouldnt-mix-and-why"
    }
  },
  {
    "id": "glicerina",
    "topic": "activos",
    "families": [
      "humectant"
    ],
    "title": "La glicerina, una vieja conocida",
    "body": "La glicerina es un humectante: atrae agua hacia la capa más externa de la piel. Está en muchas cremas aunque no sea el ingrediente estrella.",
    "try": "Busca «Glycerin» en la lista INCI de tu crema.",
    "source": {
      "title": "Revisión sobre glicerol y piel",
      "url": "https://nutrition-evidence.com/article/115932/glycerol-and-the-skin-holistic-approach-to-its-origin-and-functions"
    }
  },
  {
    "id": "retinol-constancia",
    "topic": "activos",
    "families": [
      "retinoid"
    ],
    "title": "El retinol pide paciencia",
    "body": "En un ensayo con personas mayores, la loción de retinol al 0,4 % se aplicó en el brazo durante 24 semanas antes de medir la mejora de las arrugas finas. Los activos se valoran en meses, no en días.",
    "source": {
      "title": "Arch Dermatol, 2007 · retinol en piel envejecida",
      "url": "https://www.news-medical.net/news/2007/05/23/25453.aspx"
    }
  },
  {
    "id": "bakuchiol",
    "topic": "activos",
    "families": [
      "bakuchiol",
      "retinoid"
    ],
    "title": "Bakuchiol frente a retinol",
    "body": "En un ensayo de 12 semanas con 44 personas, bakuchiol y retinol redujeron arrugas y manchas sin diferencias significativas entre ellos; con retinol hubo más descamación y escozor. Los autores piden estudios más grandes.",
    "source": {
      "title": "Br J Dermatol, 2019 (resumen de la British Association of Dermatologists)",
      "url": "https://www.skinhealthinfo.org.uk/plant-extract-found-to-rival-leading-anti-ageing-skincare-ingredient-research-shows/"
    }
  },
  {
    "id": "inci-orden",
    "topic": "habitos",
    "title": "El orden de la lista habla",
    "body": `Por ley europea, la lista de ingredientes va de mayor a menor peso; los que están por debajo del 1 % pueden ir en cualquier orden al final. Por eso ${BRAND} da más peso a lo que está arriba.`,
    "try": "Mira en qué posición está tu activo favorito.",
    "source": {
      "title": "Reglamento (CE) 1223/2009, art. 19",
      "url": "https://legislation.gov.uk/id/eur/2009/1223/article/19/4?view=plain"
    }
  }
];

export function nextDiscovery(s: AppState, preferTopic?: Discovery['topic']): Discovery | null {
  const found = s.discoveries?.found ?? {};
  const fams = new Set(s.inventory.filter((i) => i.status !== 'terminado').flatMap((i) => activesOf(i.inci)));
  const left = DISCOVERIES.filter((d) => !found[d.id]);
  if (!left.length) return null;
  const score = (d: Discovery) => (d.families?.some((f) => fams.has(f)) ? 2 : d.families?.length ? 0 : 1) + (preferTopic && d.topic === preferTopic ? 3 : 0);
  return [...left].sort((a, b) => score(b) - score(a))[0];
}
