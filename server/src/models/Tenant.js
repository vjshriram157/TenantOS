const { default: mongoose } = require("mongoose");
const moongose =require("mongoose")

const tenantSchema=new moongose.Schema({
  _id:{type:String,lowercase:true,
    Trim:true,require:true},
  companName:{type:String,Trim:true,require:true},
  plan:{type:String,enum:['free','pro'],default:'free'},
createdAt:{type:Date,default:Date.now

},
});
module.exports=mongoose.model('Tenant',tenantSchema);