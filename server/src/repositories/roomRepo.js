// FR-02, FR-06: truy vấn rooms
const mapRoom = (r) => r && { ...r, equipment: JSON.parse(r.equipment) };

export const makeRoomRepo = (db) => ({
  findAll: () => db.prepare('SELECT * FROM rooms ORDER BY code').all().map(mapRoom),
  findById: (id) => mapRoom(db.prepare('SELECT * FROM rooms WHERE id = ?').get(id)),
});
