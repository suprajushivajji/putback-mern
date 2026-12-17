const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['engineer', 'team_lead'], default: 'engineer', required: true },
    synthetic: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
)

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 12)
})

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password)
}

userSchema.set('toJSON', {
  transform: (document, result) => {
    result.id = result._id.toString()
    delete result._id
    delete result.__v
    delete result.password
    return result
  },
})

module.exports = mongoose.models.User || mongoose.model('User', userSchema)
