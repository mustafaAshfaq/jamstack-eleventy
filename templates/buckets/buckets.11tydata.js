const { set } = require("zod");

module.exports = async function () {
    return await getBuckets()
        .then(buckets => { return { buckets }; })
        .catch(err => { return { buckets: `api-error` }; })
}
function getBuckets() {
    return new Promise((res, rej) => {
        setTimeout(() => res([{ name: "example-bucket" }]), 0);
    })

}
