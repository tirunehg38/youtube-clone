export const API_KEY='AIzaSyDtAUSXYdJOP8QJkTkEoRLbM7FGRNWqPGI'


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