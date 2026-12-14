export class ApiResponse {
  /**
   * @param {string} message
   * @param {*} [data]
   * @param {object|null} [meta]
   */
  constructor(message, data = null, meta = null) {
    this.success = true;
    this.message = message;
    this.data = data;
    if (meta !== null) {
      this.meta = meta;
    }
  }
}
