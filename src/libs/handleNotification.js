import cleanObject from "./CleanObject";
import LoadEnv from "./LoadEnv";

LoadEnv();

export class ServicesNotification {
  title = {};
  body = {};
  payload = {};
  member = [];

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

      const data = {
        app_name: "trums",
        display: {
          title: this.title,
          body: this.body,
        },
        payload: this.payload,
        member: this.member,
      };

      const response = await fetch(`${url}/notification-send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      return { status: response.status, result };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  }
}
