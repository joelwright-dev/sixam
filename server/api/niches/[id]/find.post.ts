export default ownerHandler(async event => findTopics(await useDb(), idParam(event)))
