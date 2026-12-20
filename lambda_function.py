from mangum import Mangum

from api.main import app

lambda_handler = Mangum(app, lifespan="off")
