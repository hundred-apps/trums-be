import { ServicesPeopleDevices } from "../services/PeopleDevices";

export const InsertPeopleDevices = async (tx, people_devices, people_id, token) => {
  if (people_devices && people_devices.length > 0) {
    for (const devices of people_devices) {
      devices.is_active = true;
      devices.people_id = people_id;
      devices.access_token = token;

      await new ServicesPeopleDevices(devices).upsert(tx);
    }
  }
};
