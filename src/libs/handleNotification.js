import PeopleModel from "../models/PeopleModel";
import cleanObject from "./CleanObject";
import LoadEnv from "./LoadEnv";

LoadEnv();

export class ServicesNotification {
  title = {};
  body = {};
  payload = {};
  member = [];
  sending = {};

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key]; // Hapus properti yang tidak ada di data
      }
    });

    Object.assign(this, data); // Salin properti dari data ke instance
  }

  async SendNotification() {
    try {
      const url = await process.env.notif_url;

      const GetMember = await PeopleModel.findMany({
        where: {
          unique_id: {
            not: this.sending.unique_id,
          },
          people_devices: {
            some: {
              AND: [
                {
                  is_active: true,
                },
                {
                  fcm_token: {
                    not: null,
                  },
                },
              ],
            },
          },
        },
        include: {
          people_devices: {
            select: {
              fcm_token: true,
            },
          },
        },
      });

      var member = [];
      for (const element of GetMember) {
        for (const devices of element.people_devices) {
          if (devices.fcm_token !== null) {
            member.push({ lang: "id", fcm_token: devices.fcm_token });
          }
        }
      }

      const data = {
        app_name: "trums",
        display: {
          title: this.title,
          body: this.body,
        },
        send: {
          payload: this.payload,
        },
        member,
      };

      const response = await fetch(`${url}/notification-send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      return { success: response.status, result };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}

export const SendNotif = async (data) => {
  try {
    const notif = await new ServicesNotification(data);
    const result = await notif.SendNotification();

    return {
      success: true,
      error: result,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};
