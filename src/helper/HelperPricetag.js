import { CatalogueExample } from "../services/Catalogues";
import { ServiceContact } from "../services/Contact";

export const HelperPricetagCondition = async (conditions) => {
  if (!conditions) return conditions;

  // kalau array
  if (Array.isArray(conditions)) {
    await Promise.all(
      conditions.map(async (element, idx) => {
        if (element && typeof element === "object") {
          switch (element.variable_pricetag?.name) {
            case "contact":
              element.value_data = (await new ServiceContact({ unique_id: element.value }).get()) || null;
              break;

            case "location":
              element.value_data = (await new CatalogueExample({ unique_id: element.value }).get()) || null;
              break;

            default:
              element.value_data = element.value;
              break;
          }
        } else {
          // kalau string / number dsb, biarkan saja
          conditions[idx] = element;
        }
      })
    );
    return conditions;
  }

  // kalau object
  if (typeof conditions === "object") {
    switch (conditions.variable_pricetag?.name) {
      case "contact":
        conditions.value_data = (await new ServiceContact({ unique_id: conditions.value }).get()) || null;
        break;

      case "location":
        conditions.value_data = (await new CatalogueExample({ unique_id: conditions.value }).get()) || null;
        break;

      default:
        conditions.value_data = conditions.value;
        break;
    }

    return conditions;
  }

  // kalau ternyata string langsung, return apa adanya
  return conditions;
};
