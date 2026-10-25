export const API_KEY = process.env.REACT_APP_YOUTUBE_API_KEY || "";


const Value_converter=(value)=>{
    if(value>=1000000){
        return Math.floor(value/1000000).toFixed(1)+'M'
    }
    else if(value>=1000){
        return Math.floor(value/1000).toFixed(1)+'K'
    }
    else{
        return value;
    }
}
export default Value_converter;